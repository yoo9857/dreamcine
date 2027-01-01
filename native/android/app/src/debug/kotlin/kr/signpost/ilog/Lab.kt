package kr.signpost.ilog

import android.app.Activity
import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import java.io.IOException
import java.util.UUID
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.withContext
import kr.signpost.ilog.core.data.OwnedPurchase
import kr.signpost.ilog.core.data.ShopEvent
import kr.signpost.ilog.core.data.VipPlan
import kr.signpost.ilog.core.data.VipShop
import kr.signpost.ilog.feature.account.GoogleFault
import kr.signpost.ilog.feature.account.GoogleIdentity
import kr.signpost.ilog.feature.account.GoogleToken
import okhttp3.OkHttpClient
import okhttp3.Request

/**
 * 연습용 Google. 이 PC 의 연습 서버가 시험용 열쇠로 서명한 신원을 준다.
 * 진짜 서버는 Google 의 열쇠만 믿으므로 받아 주지 않고, 출시용 앱에는 이 파일이 들어가지 않는다.
 */
internal class LabGoogle(private val client: OkHttpClient) : GoogleIdentity {
    override suspend fun ask(context: Context, clientId: String, nonceHash: String) = withContext(Dispatchers.IO) {
        try {
            client.newCall(Request.Builder().url("http://10.0.2.2:3190/google?aud=$clientId&nonce=$nonceHash").build()).execute().use { GoogleToken(it.body.string(), "김하늘") }
        } catch (error: IOException) {
            throw GoogleFault("연습용 Google 이 켜져 있지 않아요.", error)
        }
    }

    override suspend fun forget(context: Context) = Unit
}

/** 연습용 가게. 돈이 나가지 않고, 산 것은 앱을 껐다 켜도 남는다. 표에 누가 무엇을 샀는지 적어 연습 서버가 Google 처럼 답한다. */
internal class LabShop(private val saved: SharedPreferences) : VipShop {
    private val news = Channel<ShopEvent>(Channel.UNLIMITED)
    override val events = news.receiveAsFlow()

    override suspend fun plans() = listOf(VipPlan(VipPlan.Period.Monthly, "₩12,900", 12_900_000_000), VipPlan(VipPlan.Period.Yearly, "₩123,000", 123_000_000_000))

    override suspend fun buy(activity: Activity, plan: VipPlan, account: String) {
        delay(600.milliseconds)
        val token = "lab~${plan.period.id}~$account~${UUID.randomUUID()}"
        saved.edit { putString("token", token) }
        news.trySend(ShopEvent.Bought(OwnedPurchase(token, isPending = false)))
    }

    override suspend fun owned() = listOfNotNull(saved.getString("token", null)).map { OwnedPurchase(it, isPending = false) }
}
