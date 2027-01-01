package kr.signpost.ilog.core.data

import android.app.Activity
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.core.network.ErrorCode

/** 결제와 복원의 결말. [message] 는 그대로 사람에게 보여 준다. */
sealed class PurchaseOutcome(val message: String, val isError: Boolean = false) {
    data object Active : PurchaseOutcome("VIP가 시작됐어요. 모든 작품을 마음껏 보세요.")

    data object Pending : PurchaseOutcome("결제를 기다리고 있어요. 결제가 끝나면 VIP가 저절로 켜져요.")

    /** 돈은 나갔는데 서버에 알리지 못했다. 앱을 다시 켤 때까지 스스로 계속 알린다. */
    data object Unconfirmed : PurchaseOutcome("결제는 끝났고 확인이 늦어지고 있어요. 앱이 계속 확인하니 다시 결제하지 마세요.")

    data object OtherAccount : PurchaseOutcome("이 구독은 다른 드림픽소 계정에서 산 것이에요. 그 계정으로 로그인해 주세요.", isError = true)

    data object NothingToRestore : PurchaseOutcome("되살릴 구독이 없어요. 구독을 산 Google 계정인지 확인해 주세요.")

    data object Ended : PurchaseOutcome("구독 기간이 끝났어요. 다시 구독하면 바로 이어져요.")

    data object Cancelled : PurchaseOutcome("")

    class Failed(message: String) : PurchaseOutcome(message, isError = true)
}

/**
 * 산 것을 서버에 알려 VIP 를 켠다. 켜고 끄는 판단은 언제나 서버가 한다.
 * 결제 직후에 앱이 꺼지거나 인터넷이 끊겨도, 다음에 켤 때 가진 구독을 모두 다시 알려 잃어버리지 않는다.
 */
@Singleton
class VipPurchases @Inject constructor(
    private val shop: VipShop,
    private val api: Api,
    private val rewards: RewardsStore,
    private val session: SessionStore,
    @AppScope scope: CoroutineScope,
) {
    private val mutableOutcomes = MutableSharedFlow<PurchaseOutcome>(extraBufferCapacity = 4)
    private val working = MutableStateFlow(false)
    private val waiting = MutableStateFlow(false)

    /** 앱을 켠 뒤로 서버가 받아 준 것. 누구의 것인지와 함께 적어, 다른 사람으로 로그인하면 다시 알린다. */
    private val confirmed = mutableSetOf<Pair<String, String>>()
    private val lock = Mutex()

    /** 결제 창에서 돌아온 결말. 스스로 확인하다가 켜진 것도 알린다. */
    val outcomes: SharedFlow<PurchaseOutcome> = mutableOutcomes.asSharedFlow()

    /** 돈이 나간 뒤 서버의 답을 기다리는 동안. */
    val isConfirming: StateFlow<Boolean> = working.asStateFlow()

    /** 돈은 나갔는데 서버가 아직 모르는 구독이 있다. 그동안은 화면에 알리고 다시 팔지 않는다. */
    val isUnconfirmed: StateFlow<Boolean> = waiting.asStateFlow()

    init {
        scope.launch {
            shop.events.collect { event ->
                val outcome = when (event) {
                    ShopEvent.Cancelled -> PurchaseOutcome.Cancelled
                    is ShopEvent.Failed -> if (event.fault == ShopFault.AlreadyOwned) restore() else PurchaseOutcome.Failed(event.fault.message)
                    is ShopEvent.Bought -> if (event.purchase.isPending) PurchaseOutcome.Pending else patiently(event.purchase.token)
                }
                mutableOutcomes.emit(outcome)
            }
        }
    }

    /** @throws ShopException */
    suspend fun plans(): List<VipPlan> = shop.plans().sortedByDescending { it.period.months }

    /** @throws ShopException */
    suspend fun buy(activity: Activity, plan: VipPlan) {
        val account = rewards.state.value.rewards?.storeAccountToken ?: throw ShopException(ShopFault.Offline)
        shop.buy(activity, plan, account)
    }

    /** 사람이 눌러서 하는 복원. 결말을 늘 말해 준다. */
    suspend fun restore(): PurchaseOutcome {
        val owned = try {
            shop.owned()
        } catch (error: ShopException) {
            return PurchaseOutcome.Failed(error.fault.message)
        }
        val paid = owned.filterNot { it.isPending }
        if (paid.isEmpty()) return if (owned.isEmpty()) PurchaseOutcome.NothingToRestore else PurchaseOutcome.Pending
        val results = paid.map { register(it.token) }
        waiting.value = PurchaseOutcome.Unconfirmed in results
        return results.firstOrNull { it == PurchaseOutcome.Active } ?: results.first()
    }

    /** 로그인하거나 앱으로 돌아올 때 조용히 한다. 새로 켜졌을 때만 알린다. */
    suspend fun sync() {
        val handle = session.handle.value
        if (handle == null || rewards.isDemo) {
            waiting.value = false
            return
        }
        val owned = try {
            shop.owned()
        } catch (error: ShopException) {
            Trace.note("vip", "가진 구독을 묻지 못함: ${error.fault}")
            return
        }
        val fresh = owned.filter { !it.isPending && (handle to it.token) !in confirmed }
        val wasActive = rewards.state.value.rewards?.vip?.isActive == true
        val results = fresh.map { register(it.token) }
        if (PurchaseOutcome.Active in results && !wasActive) mutableOutcomes.emit(PurchaseOutcome.Active)
        waiting.value = PurchaseOutcome.Unconfirmed in results
    }

    /** 방금 산 것은 몇 번 더 두드려 본다. 그래도 안 되면 다음 [sync] 가 이어서 한다. */
    private suspend fun patiently(token: String): PurchaseOutcome {
        working.value = true
        try {
            for (wait in retries) {
                val outcome = register(token)
                if (outcome != PurchaseOutcome.Unconfirmed) return outcome
                delay(wait.seconds)
            }
            return register(token).also { waiting.value = it == PurchaseOutcome.Unconfirmed }
        } finally {
            working.value = false
        }
    }

    private suspend fun register(token: String): PurchaseOutcome = lock.withLock {
        val handle = session.handle.value ?: return PurchaseOutcome.Unconfirmed
        try {
            val latest = api.send(Endpoints.registerPlayPurchase(token))
            if (session.handle.value != handle) return PurchaseOutcome.Unconfirmed
            confirmed += handle to token
            rewards.apply(latest)
            if (latest.vip.isActive) PurchaseOutcome.Active else PurchaseOutcome.Ended
        } catch (error: ApiError) {
            Trace.note("vip", "구독을 알리지 못함: ${error.code ?: error.javaClass.simpleName}")
            // 서버가 받지 않는 것은 남의 구독이거나 다른 앱의 것이다. 다시 보내도 같다.
            if (error.code == ErrorCode.Validation) PurchaseOutcome.OtherAccount else PurchaseOutcome.Unconfirmed
        }
    }

    private companion object {
        val retries = listOf(2, 5, 12)
    }
}
