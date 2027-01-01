package kr.signpost.ilog.shared

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.core.net.toUri
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.ActivityLog
import kr.signpost.ilog.core.data.Connectivity
import kr.signpost.ilog.core.data.Engagement
import kr.signpost.ilog.core.data.EngagementStore
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.data.RewardsStore
import kr.signpost.ilog.core.data.SessionStore
import kr.signpost.ilog.core.data.Settings
import kr.signpost.ilog.core.data.SettingsStore
import kr.signpost.ilog.core.data.VipPurchases
import kr.signpost.ilog.core.data.WatchHistory
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.StoreKind
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.player.PlayerPool
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Sheet

/** 어느 화면에서나 같은 값을 봐야 하는 것들. 앱의 뿌리에서 한 번 넣는다. */
@Singleton
class Stores @Inject constructor(
    val api: Api,
    val session: SessionStore,
    val settings: SettingsStore,
    val engagement: EngagementStore,
    val history: WatchHistory,
    val activity: ActivityLog,
    val players: PlayerPool,
    val rewards: RewardsStore,
    val vip: VipPurchases,
    val connectivity: Connectivity,
)

val LocalStores = staticCompositionLocalOf<Stores> { error("Stores 가 없음") }

/** 좋아요와 팔로우 상태에서 필요한 한 조각만 본다. 다른 작품의 좋아요가 바뀌어도 다시 그리지 않는다. */
@Composable
fun <T> engagement(key: Any?, pick: (Engagement) -> T): T {
    val store = LocalStores.current.engagement
    val flow: Flow<T> = remember(store, key) { store.state.map(pick).distinctUntilChanged() }
    val value by flow.collectAsStateWithLifecycle(remember(store, key) { pick(store.state.value) })
    return value
}

@Composable
fun settings(): Settings {
    val state by LocalStores.current.settings.state.collectAsStateWithLifecycle()
    return state ?: Settings()
}

@Composable
fun signedInHandle(): String? {
    val handle by LocalStores.current.session.handle.collectAsStateWithLifecycle()
    return handle
}

/** 목록에 보여도 되는 작품만. 고른 관람 연령보다 높은 등급과 차단한 사람의 작품은 어디에도 나오지 않는다. */
@Composable
fun visible(items: List<FeedItem>): List<FeedItem> {
    val audience = settings().audience
    val blocked = engagement(Unit) { it.blocked }
    return remember(items, audience, blocked) { items.filter { audience.allows(it.ageRating) && it.creator.handle !in blocked } }
}

/** 로그인이 필요한 행동의 공통 문. 로그인하지 않았으면 행동 대신 로그인 화면을 연다. */
@Composable
fun rememberMemberGate(): (suspend () -> Unit) -> Unit {
    val router = LocalRouter.current
    val session = LocalStores.current.session
    val scope = rememberCoroutineScope()
    return remember(router, session, scope) {
        { action ->
            if (session.handle.value == null) {
                router.sheet = Sheet.SignIn
            } else {
                scope.launch {
                    try {
                        action()
                    } catch (error: ApiError) {
                        router.say(error)
                    }
                }
            }
        }
    }
}

/** 끊겨서 실패한 화면은 연결이 돌아오면 스스로 다시 시도한다. */
@Composable
fun RetryWhenOnline(error: ApiError?, onRetry: () -> Unit) {
    val link = LocalStores.current.connectivity.link
    val retry by rememberUpdatedState(onRetry)
    LaunchedEffect(error) {
        if (error !is ApiError.Offline) return@LaunchedEffect
        link.first { !it.isOnline }
        link.first { it.isOnline }
        retry()
    }
}

/** 웹 페이지는 앱 안의 브라우저 탭으로 연다. 뒤로 가면 보던 화면이다. */
@Composable
fun rememberWebOpener(): (String) -> Unit {
    val context = LocalContext.current
    val router = LocalRouter.current
    return remember(context, router) {
        { address -> if (!context.openLink(address.toUri())) router.say("열 수 있는 앱이 없어요.", isError = true) }
    }
}

private fun Context.openLink(uri: Uri): Boolean = runCatching {
    if (uri.scheme == "https") {
        val colors = CustomTabColorSchemeParams.Builder().setToolbarColor(Theme.background.toArgb()).build()
        CustomTabsIntent.Builder().setDefaultColorSchemeParams(colors).setShowTitle(true).build().launchUrl(this, uri)
    } else {
        startActivity(Intent(Intent.ACTION_VIEW, uri))
    }
}.isSuccess

@Composable
fun rememberSubscriptionManager(store: StoreKind?): () -> Unit {
    val context = LocalContext.current
    val router = LocalRouter.current
    return remember(context, router, store) {
        {
            // 해지와 결제 수단은 산 스토어에서만 바꿀 수 있다. Play 스토어 앱이 있으면 그 앱이 받는다.
            val address = if (store == StoreKind.AppStore) Links.APP_STORE_SUBSCRIPTIONS else Links.playSubscription(context.packageName)
            if (runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, address.toUri())) }.isFailure) router.say("열 수 있는 앱이 없어요.", isError = true)
        }
    }
}

@Composable
fun rememberShare(): (title: String, link: String) -> Unit {
    val context = LocalContext.current
    return remember(context) {
        { title, link ->
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TITLE, title).putExtra(Intent.EXTRA_TEXT, link)
            context.startActivity(Intent.createChooser(send, null))
        }
    }
}
