package kr.signpost.ilog.core.data

import android.app.Activity
import kotlinx.coroutines.flow.Flow

/** 스토어에서 파는 VIP 요금제 하나. 값은 스토어가 준 그대로 보여 준다. 나라마다 다르다. */
data class VipPlan(val period: Period, val price: String, val micros: Long) {
    /** [id] 는 Play Console 에 만든 기본 요금제의 이름이다. */
    enum class Period(val id: String, val months: Int) { Monthly("monthly", 1), Yearly("yearly", 12) }
}

/** 이 스토어 계정이 지금 가진 구독. [isPending] 은 편의점 결제처럼 아직 돈을 내지 않은 것이다. */
data class OwnedPurchase(val token: String, val isPending: Boolean)

sealed interface ShopEvent {
    data class Bought(val purchase: OwnedPurchase) : ShopEvent

    data object Cancelled : ShopEvent

    data class Failed(val fault: ShopFault) : ShopEvent
}

enum class ShopFault(val message: String) {
    /** Play 스토어가 없거나, 로그인하지 않았거나, 오래된 기기. */
    Unavailable("이 휴대폰에서는 Google Play 결제를 쓸 수 없어요. Play 스토어에 로그인했는지 확인해 주세요."),
    Offline("Google Play에 연결하지 못했어요. 인터넷을 확인하고 다시 시도해 주세요."),
    AlreadyOwned("이미 구독하고 있어요. 구매 복원을 눌러 주세요."),
    Broken("결제를 마치지 못했어요. 돈은 나가지 않았어요. 잠시 후 다시 시도해 주세요."),
}

class ShopException(val fault: ShopFault) : Exception(fault.message)

/** 구독을 파는 곳. 앱에서는 Google Play 이고, 개발용 앱에서만 연습용 가게로 바꿀 수 있다. */
interface VipShop {
    /** 결제 창이 닫힌 뒤의 소식. 앱 밖에서 끝난 결제도 여기로 온다. */
    val events: Flow<ShopEvent>

    /** @throws ShopException */
    suspend fun plans(): List<VipPlan>

    /** 결제 창을 띄운다. 결과는 [events] 로 온다. [account] 는 서버가 누구의 구매인지 아는 값이다. @throws ShopException */
    suspend fun buy(activity: Activity, plan: VipPlan, account: String)

    /** @throws ShopException */
    suspend fun owned(): List<OwnedPurchase>
}
