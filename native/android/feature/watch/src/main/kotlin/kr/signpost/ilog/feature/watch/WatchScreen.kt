package kr.signpost.ilog.feature.watch

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onLayoutRectChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.WorkType
import kr.signpost.ilog.core.player.NowPlaying
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.RowSkeleton
import kr.signpost.ilog.designsystem.Skeleton
import kr.signpost.ilog.designsystem.SlidePanel
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.ambient
import kr.signpost.ilog.designsystem.loadingLabel
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.zoom
import kr.signpost.ilog.shared.CommentsBody
import kr.signpost.ilog.shared.CommentsViewModel
import kr.signpost.ilog.shared.RetryWhenOnline
import kr.signpost.ilog.shared.pictureInPicture
import kr.signpost.ilog.shared.settings
import kr.signpost.ilog.shared.visible

private val readable = Modifier.widthIn(max = 760.dp).fillMaxWidth()

@Composable
fun WatchScreen(ref: EpisodeRef) {
    val model = hiltViewModel<WatchViewModel, WatchViewModel.Factory>(key = "watch-${ref.id}") { it.create(ref) }
    val state by model.state.collectAsStateWithLifecycle()
    val player by model.engine.state.collectAsStateWithLifecycle()
    // 링크로 바로 들어와도 고른 관람 연령을 지킨다.
    val isRestricted = state.episode?.let { !settings().audience.allows(it.ageRating) } ?: false
    var frame by remember { mutableStateOf<IntRect?>(null) }
    val isInWindow = pictureInPicture(model.engine, isAllowed = !isRestricted, frame)
    // 작은 창에 있는 동안에도 화면은 살아 있다. 완전히 가려졌을 때만 멈춘다.
    LifecycleStartEffect(model) {
        model.startOnce()
        onStopOrDispose {
            model.engine.pause()
            model.engine.saveProgress()
        }
    }
    val context = LocalContext.current
    val router = LocalRouter.current
    val isFromHome = rememberSaveable { router.tab == AppTab.Home }
    val workType = state.detail?.series?.workType
    // 홈에서 연 드라마와 영화만 보너스에 센다.
    LaunchedEffect(workType) { model.engine.isFromHome = isFromHome && (workType == WorkType.Series || workType == WorkType.Film) }
    DisposableEffect(model) {
        val nowPlaying = NowPlaying(context, model.engine)
        onDispose { nowPlaying.close() }
    }
    LaunchedEffect(isRestricted, player.isPlaying) { if (isRestricted) model.engine.pause() }

    val window = LocalWindowInfo.current.containerDpSize
    val isFlat = isInWindow || (window.width > window.height && window.height < 500.dp)
    var showsComments by rememberSaveable { mutableStateOf(false) }
    // 댓글을 여는 동안 키 큰 영상은 작아져서, 영상과 댓글이 함께 보인다.
    val share by animateFloatAsState(if (showsComments) 0.36f else 0.6f, spring(stiffness = Spring.StiffnessMediumLow), label = "stage")
    val ratio = ref.aspectRatio ?: player.playback?.aspectRatio ?: (16.0 / 9)
    Column(Modifier.fillMaxSize().ambient(ref.thumbUrl ?: state.episode?.thumbUrl)) {
        Box(Modifier.fillMaxWidth().background(Color.Black).then(if (isFlat) Modifier else Modifier.statusBarsPadding()).height(stageHeight(window, ratio.toFloat(), share, isFlat)).onLayoutRectChanged(0, 100) { if (!isInWindow) frame = it.boundsInWindow }.background(Color.Black).zoom(ref.origin)) {
            if (isRestricted) AudienceBarrier() else PlayerStage(model.engine, ref.thumbUrl ?: state.episode?.thumbUrl, state, isInWindow)
        }
        if (isFlat) return@Column
        Box(Modifier.weight(1f), Alignment.TopCenter) {
            // 창이 덮은 글은 화면 읽기 프로그램에도 읽히지 않는다.
            Information(ref, state, model, { showsComments = true }, if (showsComments) Modifier.clearAndSetSemantics {} else Modifier)
            val count = state.episode?.commentCount?.takeIf { it > 0 }?.let(Format::count)
            SlidePanel(showsComments, { showsComments = false }, "댓글", readable, count) {
                CommentsBody(hiltViewModel<CommentsViewModel, CommentsViewModel.Factory>(key = "comments-${ref.id}") { it.create(ref.id) }, state.isCommentsClosed)
            }
        }
    }
}

/** 폭에 맞추되 세로 영상이 화면을 다 차지하지는 않게 한다. 휴대폰을 가로로 돌리면 영상만 남는다. */
private fun stageHeight(window: DpSize, ratio: Float, share: Float, isFlat: Boolean): Dp =
    if (isFlat) window.height else minOf(window.width / maxOf(ratio, 0.5f), window.height * share)

@Composable
private fun Information(ref: EpisodeRef, state: WatchState, model: WatchViewModel, onComments: () -> Unit, modifier: Modifier) {
    val suggestions = visible(state.suggestions).filter { it.id != ref.id && it.series.id != state.episode?.seriesId }.take(MOST_SUGGESTIONS)
    LazyColumn(modifier.fillMaxSize(), contentPadding = PaddingValues(top = 14.dp, bottom = 28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        val episode = state.episode
        val phase = state.phase
        when {
            phase is Phase.Failed -> item("failed") {
                RetryWhenOnline(phase.error, model::load)
                FailureView(phase.error, model::load)
            }
            phase != Phase.Loaded || episode == null -> item("skeleton") { WatchSkeleton(readable.padding(horizontal = Theme.gutter)) }
            else -> {
                val detail = state.detail?.takeIf { it.episodes.size > 1 }
                val creator = state.creator
                item("header") {
                    Column(readable) {
                        EpisodeHeader(episode, state.detail?.series)
                        CreditLine(model.engine, Modifier.padding(horizontal = Theme.gutter).padding(top = 3.dp))
                    }
                }
                if (creator != null) item("creator") { CreatorRow(creator, readable.padding(top = 10.dp)) }
                item("actions") { ActionRow(episode, creator, onComments, readable.padding(top = 8.dp)) }
                if (detail != null) item("episodes") { Box(Modifier.padding(top = 12.dp)) { EpisodeShelf(detail, episode.id, creator) } }
                if (suggestions.isNotEmpty()) {
                    item("suggestions") { ListTitle("이어서 볼 만한 작품", readable.padding(top = 12.dp)) }
                    items(suggestions, { "next-${it.id}" }) { SuggestionRow(it, "next-${ref.id}", readable.padding(vertical = 6.dp)) }
                }
                item("bottom") { Box(Modifier.navigationBarsPadding()) }
            }
        }
    }
}

private const val MOST_SUGGESTIONS = 6

@Composable
private fun WatchSkeleton(modifier: Modifier) {
    Column(modifier.loadingLabel(), Arrangement.spacedBy(12.dp)) {
        Skeleton(Modifier.size(210.dp, 24.dp))
        Skeleton(Modifier.size(150.dp, 12.dp))
        RowSkeleton(1, Modifier.padding(vertical = 8.dp), 34.dp, 34.dp, 17.dp)
        RowSkeleton(3, leadingWidth = 132.dp, leadingHeight = 74.dp)
    }
}
