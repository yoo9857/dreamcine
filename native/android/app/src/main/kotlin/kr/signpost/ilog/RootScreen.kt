package kr.signpost.ilog

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.compose.rememberLifecycleOwner
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kr.signpost.ilog.designsystem.IlogTheme
import kr.signpost.ilog.designsystem.LocalBottomBarHeight
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.feature.onboarding.OnboardingScreen
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.LocalZoomStage
import kr.signpost.ilog.navigation.Router
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.Stores
import kr.signpost.ilog.shared.hasWallet

@Composable
fun RootScreen(router: Router, stores: Stores) {
    val settings by stores.settings.state.collectAsStateWithLifecycle()
    val isReady by stores.session.isReady.collectAsStateWithLifecycle()
    IlogTheme {
        CompositionLocalProvider(LocalStores provides stores, LocalRouter provides router) {
            Box(Modifier.fillMaxSize().background(Theme.background)) {
                when (settings?.isOnboarded.takeIf { isReady }) {
                    null -> Unit
                    // 관람 연령을 고르기 전에는 작품을 하나도 받지 않는다.
                    false -> OnboardingScreen()
                    true -> {
                        FollowSession(router, stores)
                        // 덮인 동안에는 뒤의 영상이 멈춘다. 닫히면 이어서 나온다.
                        val behind = rememberLifecycleOwner(if (router.sheet == Sheet.SignIn) Lifecycle.State.STARTED else Lifecycle.State.RESUMED)
                        CompositionLocalProvider(LocalLifecycleOwner provides behind) { MainScreen(router) }
                        AccountCover(router)
                    }
                }
                NoticeBanner(router, Modifier.align(Alignment.BottomCenter))
            }
        }
    }
}

/** 사람이 바뀌면 앞사람의 것을 지우고 새 사람의 것을 받는다. 결제하고 알리지 못한 구독도 여기서 이어 알린다. */
@Composable
private fun FollowSession(router: Router, stores: Stores) {
    val handle by stores.session.handle.collectAsStateWithLifecycle()
    var shown by remember { mutableStateOf(handle) }
    val scope = rememberCoroutineScope()
    val isOnline by remember(stores) { stores.connectivity.link.map { it.isOnline }.distinctUntilChanged() }.collectAsStateWithLifecycle(stores.connectivity.isOnline())
    // 끊긴 채로 켰다면, 이어지는 순간 처음부터 다시 받는다.
    LaunchedEffect(handle, isOnline) {
        if (handle != shown) {
            stores.engagement.clear()
            stores.rewards.clear()
            // 미리 받아 둔 재생 정보에는 앞사람이 열어 둔 것과 보던 자리가 담겨 있다.
            stores.players.clear()
            shown = handle
        }
        if (handle != null) stores.session.refresh()
        if (handle != null || stores.rewards.isDemo) stores.rewards.refresh()
        stores.vip.sync()
    }
    val isUnconfirmed by stores.vip.isUnconfirmed.collectAsStateWithLifecycle()
    LifecycleResumeEffect(isUnconfirmed) {
        val sync = scope.launch {
            stores.vip.sync()
            while (isUnconfirmed) {
                delay(30.seconds)
                stores.vip.sync()
            }
        }
        onPauseOrDispose { sync.cancel() }
    }
    LaunchedEffect(Unit) { stores.session.expirations.collect { router.say("로그인이 만료됐어요. 다시 로그인해 주세요.", isError = true) } }
    LaunchedEffect(Unit) { stores.vip.outcomes.collect { if (it.message.isNotEmpty()) router.say(it.message, it.isError) } }
}

/** 세로 막대가 놓인 화면에서 탭의 첫 화면이 비켜 설 폭. */
internal val LocalRailWidth = compositionLocalOf { 0.dp }

@Composable
private fun MainScreen(router: Router) {
    // 취향 설문은 화면 전체를 쓴다.
    val asksTaste = router.tab == AppTab.Recommend && LocalStores.current.settings.state.collectAsStateWithLifecycle().value?.taste == null
    val showsTabs = router.isAtRoot && !asksTaste
    val hasRail = LocalWindowInfo.current.containerDpSize.width >= TabBarDefaults.railFrom
    val system = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    val direction = LocalLayoutDirection.current
    val rail = TabBarDefaults.railWidth + WindowInsets.safeDrawing.asPaddingValues().calculateStartPadding(direction)
    val bottom = when {
        asksTaste -> 0.dp
        hasRail -> system
        else -> system + TabBarDefaults.height
    }
    val rewards = LocalStores.current.rewards
    val wallet by rewards.state.collectAsStateWithLifecycle()
    val isMember = hasWallet()
    // 작품을 보고 돌아올 때마다 받을 것이 생겼는지 본다. 지갑이 없는 손님은 서버에 묻지 않는다.
    LaunchedEffect(router.isAtRoot, isMember) { if (router.isAtRoot && isMember) rewards.refresh() }
    val marked = AppTab.Bonus.takeIf { isMember && wallet.rewards?.hasToClaim == true }
    Box(Modifier.fillMaxSize()) {
        SharedTransitionLayout {
            CompositionLocalProvider(
                LocalZoomStage provides this,
                LocalBottomBarHeight provides bottom,
                LocalRailWidth provides if (hasRail && !asksTaste) rail else 0.dp,
            ) { AppNavigation(router) }
        }
        if (hasRail) {
            AnimatedVisibility(showsTabs, Modifier.align(Alignment.CenterStart), enter = fadeIn() + slideInHorizontally(), exit = fadeOut() + slideOutHorizontally()) { TabRail(router, marked) }
        } else {
            AnimatedVisibility(showsTabs, Modifier.align(Alignment.BottomCenter), enter = fadeIn() + slideInVertically { it / 2 }, exit = fadeOut() + slideOutVertically { it / 2 }) { TabBar(router, marked) }
        }
    }
    AppSheets(router)
}
