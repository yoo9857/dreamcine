package kr.signpost.ilog.core.data

import android.app.Activity
import kotlin.time.Instant
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kr.signpost.ilog.core.model.Me
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoint
import kr.signpost.ilog.core.network.ServerFault
import kr.signpost.ilog.core.network.SessionCookies

internal val haneul = Me("u1", "haneul", "haneul@example.com", "김하늘", hasPassword = false, createdAt = Instant.parse("2027-01-01T00:00:00Z"))

internal fun fault(code: String, status: Int) = ApiError.Server(ServerFault(status, code, message = ""))

/** 경로마다 정해 둔 답을 준다. 답은 부를 때마다 새로 정해, 실패했다가 되는 경우도 그린다. */
internal class FakeApi : Api {
    val answers = mutableMapOf<String, () -> Any?>()
    val calls = mutableListOf<Endpoint<*>>()
    override val sessionExpirations = MutableSharedFlow<Unit>()

    override suspend fun <T> send(endpoint: Endpoint<T>): T {
        calls += endpoint
        val path = endpoint.path.joinToString("/")
        val answer = answers[path] ?: throw AssertionError("정하지 않은 요청: $path")
        @Suppress("UNCHECKED_CAST")
        return answer() as T
    }

    fun count(path: String) = calls.count { it.path.joinToString("/") == path }
}

internal class FakeVault(var kept: StoredSession? = null) : SessionVault {
    override fun load() = kept

    override fun save(session: StoredSession) {
        kept = session
    }

    override fun clear() {
        kept = null
    }
}

internal class FakeShop : VipShop {
    val news = Channel<ShopEvent>(Channel.UNLIMITED)
    var owned = emptyList<OwnedPurchase>()
    override val events = news.receiveAsFlow()

    override suspend fun plans() = emptyList<VipPlan>()

    override suspend fun buy(activity: Activity, plan: VipPlan, account: String) = Unit

    override suspend fun owned() = owned

    fun sell(token: String) {
        owned = owned + OwnedPurchase(token, isPending = false)
        news.trySend(ShopEvent.Bought(owned.last()))
    }
}

/** 로그인한 채로 앱을 켠 모습. */
internal fun signedIn(api: Api, scope: CoroutineScope, vault: FakeVault = FakeVault(StoredSession("t1", haneul))) =
    SessionStore(api, SessionCookies("https://dreamfixo.com"), vault, scope)
