package kr.signpost.ilog.feature.home

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.items
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.layout
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.PagedState
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.network.FeedKind
import kr.signpost.ilog.designsystem.ChipBar
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.LocalBottomBarHeight
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Refreshable
import kr.signpost.ilog.designsystem.SectionHeader
import kr.signpost.ilog.designsystem.Shelf
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.statusFade
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.CompactGridSkeleton
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.ResumeTile
import kr.signpost.ilog.shared.RetryWhenOnline
import kr.signpost.ilog.shared.WorkTile
import kr.signpost.ilog.shared.compactColumns
import kr.signpost.ilog.shared.paged
import kr.signpost.ilog.shared.signedInHandle
import kr.signpost.ilog.shared.visible
import kr.signpost.ilog.shared.wide

private val side = Theme.gutter

@Composable
fun HomeScreen(model: HomeViewModel = hiltViewModel()) {
    val state by model.state.collectAsStateWithLifecycle()
    val list = model.list(state.kind)
    val works by list.state.collectAsStateWithLifecycle()
    LifecycleResumeEffect(model) {
        model.loadIfStale()
        onPauseOrDispose {}
    }
    Refreshable(state.isRefreshing, model::refresh, indicator = Modifier.statusBarsPadding()) { HomeContent(state, works, model) }
}

@Composable
private fun HomeContent(state: HomeState, works: PagedState<FeedItem>, model: HomeViewModel) {
    val router = LocalRouter.current
    val member = signedInHandle()
    val history by LocalStores.current.history.entries.collectAsStateWithLifecycle()
    val resumable = remember(history) { history.filter { it.isResumable }.take(10) }
    val popular = visible(state.popular)
    val shown = visible(works.items)
    val needsSignIn = state.kind == FeedKind.Following && member == null

    val grid = rememberLazyGridState()
    LazyVerticalGrid(
        compactColumns,
        // 큰 그림은 시계 뒤까지 차고, 글자가 올라올 만큼 내리면 위를 덮는다.
        Modifier.fillMaxSize().statusFade { if (grid.firstVisibleItemIndex > 0) 1f else (grid.firstVisibleItemScrollOffset / 600f).coerceAtMost(1f) },
        grid,
        PaddingValues(start = side, end = side, bottom = LocalBottomBarHeight.current + 24.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalArrangement = Arrangement.spacedBy(22.dp),
    ) {
        wide("hero") {
            Bleed {
                when (val phase = state.phase) {
                    is Phase.Failed -> {
                        RetryWhenOnline(phase.error, model::reload)
                        FailureView(phase.error, model::reload, Modifier.padding(top = 160.dp))
                    }
                    Phase.Loaded -> if (popular.isNotEmpty()) HeroCarousel(popular.take(5)) else Box(Modifier.statusBarsPadding().padding(top = 60.dp))
                    else -> HeroSkeleton()
                }
                // 그림에 빛이 번지는 여백이 있어, 글자가 있는 가운데만 잘라 쓴다. (iPhone 앱과 같은 크기)
                Image(painterResource(DesignR.drawable.logo), "드림픽소", Modifier.statusBarsPadding().padding(start = 12.dp, top = 4.dp).size(92.dp, 40.dp).clipToBounds(), contentScale = ContentScale.Crop)
            }
        }
        if (resumable.isNotEmpty()) wide("resume") {
            Section("이어보기") { Shelf { items(resumable, { it.episodeId }) { ResumeTile(it, "resume", Modifier.width(190.dp)) } } }
        }
        if (popular.size >= 5) wide("rank") { Section("지금 인기 순위") { RankShelf(popular.take(10)) } }
        val shorts = popular.filter { it.isShortForm }
        if (shorts.size >= 3) wide("shorts") {
            Section("세로로 즐기는 숏폼") { Shelf { items(shorts, { it.id }) { WorkTile(it, "short", Modifier.width(150.dp), 9f / 16) } } }
        }
        val creators = popular.map { it.creator }.distinctBy { it.handle }
        if (creators.size >= 4) wide("creators") { Section("지금 주목받는 크리에이터") { CreatorShelf(creators) } }

        wide("works-header") {
            Bleed {
                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    SectionHeader("모든 작품")
                    ChipBar(FeedKind.entries, state.kind, FeedKind::label, model::select)
                }
            }
        }
        if (needsSignIn) {
            wide("sign-in") {
                PromptView(Glyph.People, "좋아하는 크리에이터를 모아 보세요", "로그인하고 팔로우하면 새 작품이 여기에 모여요.", action = "로그인") { router.sheet = Sheet.SignIn }
            }
        } else {
            paged(
                model.list(state.kind), works, shown, { it.id }, model::reloadList, model::loadMore,
                skeleton = { CompactGridSkeleton() },
                empty = {
                    if (state.kind == FeedKind.Following) {
                        PromptView(Glyph.People, "팔로우한 크리에이터가 없어요", "마음에 드는 작품의 크리에이터를 팔로우해 보세요.", action = "인기 작품 보기") { model.select(FeedKind.Popular) }
                    } else {
                        PromptView(Glyph.Film, "아직 작품이 없어요", "새 작품이 올라오면 여기에 보여요.")
                    }
                },
            ) { WorkTile(it, "home-${state.kind.wire}", showsSignals = true) }
        }
    }
}

/** 제목과 선반 하나. */
@Composable
private fun Section(title: String, content: @Composable () -> Unit) = Bleed {
    Column(Modifier.padding(top = 8.dp), Arrangement.spacedBy(14.dp)) {
        SectionHeader(title)
        content()
    }
}

/** 격자의 양쪽 여백을 넘어 화면 끝까지 쓴다. */
@Composable
private fun Bleed(content: @Composable () -> Unit) {
    Box(
        Modifier.layout { measurable, constraints ->
            val extra = side.roundToPx() * 2
            val placeable = measurable.measure(constraints.copy(minWidth = constraints.maxWidth + extra, maxWidth = constraints.maxWidth + extra))
            layout(constraints.maxWidth, placeable.height) { placeable.place(-extra / 2, 0) }
        },
    ) { content() }
}
