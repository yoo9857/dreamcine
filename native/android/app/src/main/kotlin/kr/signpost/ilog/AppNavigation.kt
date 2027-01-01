package kr.signpost.ilog

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.navigation3.rememberViewModelStoreNavEntryDecorator
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberDecoratedNavEntries
import androidx.navigation3.runtime.rememberSaveableStateHolderNavEntryDecorator
import androidx.navigation3.ui.NavDisplay
import kr.signpost.ilog.feature.account.AccountScreen
import kr.signpost.ilog.feature.account.DeleteAccountScreen
import kr.signpost.ilog.feature.bonus.BonusScreen
import kr.signpost.ilog.feature.bonus.CreatorTierScreen
import kr.signpost.ilog.feature.bonus.CreditHistoryScreen
import kr.signpost.ilog.feature.bonus.RouletteScreen
import kr.signpost.ilog.feature.creator.CreatorScreen
import kr.signpost.ilog.feature.creator.TagScreen
import kr.signpost.ilog.feature.home.HomeScreen
import kr.signpost.ilog.feature.library.LibraryScreen
import kr.signpost.ilog.feature.profile.NotificationsScreen
import kr.signpost.ilog.feature.profile.ProfileScreen
import kr.signpost.ilog.feature.profile.ViewingSettingsScreen
import kr.signpost.ilog.feature.quickwatch.QuickWatchScreen
import kr.signpost.ilog.feature.recommend.RecommendScreen
import kr.signpost.ilog.feature.search.SearchScreen
import kr.signpost.ilog.feature.series.SeriesScreen
import kr.signpost.ilog.feature.watch.WatchScreen
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.Router

/** 어떤 [Route] 가 어떤 화면인지 아는 유일한 곳. */
private val screens = entryProvider<Route> {
    entry<Route.Recommend> { BesideRail { RecommendScreen() } }
    entry<Route.QuickWatch> { BesideRail { QuickWatchScreen() } }
    entry<Route.Home> { BesideRail { HomeScreen() } }
    entry<Route.Bonus> { BesideRail { BonusScreen() } }
    entry<Route.Profile> { BesideRail { ProfileScreen() } }
    entry<Route.Watch> { WatchScreen(it.ref) }
    entry<Route.Series> { SeriesScreen(it.id, it.creator) }
    entry<Route.Creator> { CreatorScreen(it.user) }
    entry<Route.Tag> { TagScreen(it.name) }
    entry<Route.Search> { SearchScreen() }
    entry<Route.ViewingSettings> { ViewingSettingsScreen() }
    entry<Route.Library> { LibraryScreen() }
    entry<Route.CreditHistory> { CreditHistoryScreen() }
    entry<Route.Roulette> { RouletteScreen() }
    entry<Route.Notifications> { NotificationsScreen() }
    entry<Route.Account> { AccountScreen() }
    entry<Route.DeleteAccount> { DeleteAccountScreen() }
    entry<Route.CreatorTier> { CreatorTierScreen() }
}

private const val MOVE_MS = 320

/** 넓은 화면에서 탭의 첫 화면은 세로 막대 옆에 놓인다. 그 위에 열리는 화면은 전체를 쓴다. */
@Composable
private fun BesideRail(content: @Composable () -> Unit) {
    Box(Modifier.padding(start = LocalRailWidth.current)) { content() }
}

@Composable
fun AppNavigation(router: Router, modifier: Modifier = Modifier) {
    // 탭마다 자기 길과 화면 상태를 지킨다. 다른 탭에 다녀와도 보던 자리 그대로다.
    val entries: Map<AppTab, List<NavEntry<Route>>> = AppTab.entries.associateWith { tab ->
        rememberDecoratedNavEntries(
            backStack = router.stack(tab),
            entryDecorators = listOf(rememberSaveableStateHolderNavEntryDecorator(), rememberViewModelStoreNavEntryDecorator()),
            entryProvider = screens,
        )
    }
    // 홈이 아닌 탭의 첫 화면에서 뒤로 가면 홈으로 간다. 홈에서는 시스템이 앱을 내린다.
    BackHandler(router.isAtRoot && router.tab != AppTab.Home) { router.back() }
    NavDisplay(
        entries = entries.getValue(router.tab),
        modifier = modifier,
        onBack = router::back,
        transitionSpec = { fadeIn(tween(MOVE_MS)) + scaleIn(tween(MOVE_MS), 0.96f) togetherWith fadeOut(tween(MOVE_MS)) },
        popTransitionSpec = { fadeIn(tween(MOVE_MS)) togetherWith fadeOut(tween(MOVE_MS)) + scaleOut(tween(MOVE_MS), 0.94f) },
        predictivePopTransitionSpec = { fadeIn(tween(MOVE_MS)) togetherWith fadeOut(tween(MOVE_MS)) + scaleOut(tween(MOVE_MS), 0.9f) },
    )
}

