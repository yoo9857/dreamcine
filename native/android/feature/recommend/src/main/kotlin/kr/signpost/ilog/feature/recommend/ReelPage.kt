package kr.signpost.ilog.feature.recommend

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.Recommendation
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.core.player.PlayerPhase
import kr.signpost.ilog.designsystem.Backdrop
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LocalBottomBarHeight
import kr.signpost.ilog.designsystem.RemoteImage
import kr.signpost.ilog.designsystem.Spinner
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.shared.Captions
import kr.signpost.ilog.shared.FullScreenVideo
import kr.signpost.ilog.shared.PlayerGate
import kr.signpost.ilog.shared.VideoSurface
import kr.signpost.ilog.shared.engagement
import kr.signpost.ilog.shared.rememberLikeToggle
import kr.signpost.ilog.shared.signedInHandle

private val shade = Theme.fade(
    0f to Color.Black.copy(alpha = 0.45f),
    0.18f to Color.Transparent,
    0.55f to Color.Transparent,
    1f to Color.Black.copy(alpha = 0.8f),
)

/** 가로 작품은 오른쪽 아래의 단추들과 겹치지 않도록 가운데보다 조금 위에 놓는다. */
private val lift = 50.dp

private val FeedItem.ratio get() = (aspectRatio ?: (16.0 / 9)).toFloat()

/** 한 화면에 한 편. 세로 작품은 화면을 가득 채우고, 가로 작품은 글과 겹치지 않는 자리에 원래 비율로 놓는다. */
@Composable
internal fun ReelPage(entry: Recommendation, state: RecommendState, model: RecommendViewModel) {
    val item = entry.item
    val engine = state.engines[entry.id]
    var isScrubbing by remember { mutableStateOf(false) }
    var isFull by remember { mutableStateOf(false) }
    val calm by animateFloatAsState(if (isScrubbing) 0f else 1f, tween(150), label = "calm")
    val like = engagement(item.id) { it.like(item) }
    val toggle = rememberLikeToggle(item.id)
    val isMember = signedInHandle() != null
    // 휴대폰을 가로로 들면 영상이 이미 화면을 채운다. 제목은 아래쪽 글로 옮긴다.
    val window = LocalWindowInfo.current.containerDpSize
    val hasTopTitle = item.ratio > 1 && !(window.width > window.height && window.height < 500.dp)
    var hearts by remember { mutableIntStateOf(0) }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        Backdrop(item.thumbUrl, Modifier.fillMaxSize())
        Picture(item, engine.takeUnless { isFull }, if (hasTopTitle) lift else 0.dp)
        Box(Modifier.fillMaxSize().background(shade))
        Box(
            Modifier.fillMaxSize()
                .semantics {
                    onClick("재생 또는 멈춤") {
                        engine?.togglePlay()
                        true
                    }
                }
                .reelGestures(
                    engine,
                    // 두 번 두드리기는 좋아요만 한다. 이미 눌렀다면 취소하지 않는다.
                    onDoubleTap = {
                        if (isMember) hearts += 1
                        if (!like.isOn) toggle(like)
                    },
                ),
        )
        if (hasTopTitle) FullScreenButton(item.ratio, calm) { isFull = true }
        engine?.let { ReelStatus(it) }
        HeartBurst(hearts)
        if (hasTopTitle) ReelTitle(entry, Modifier.align(Alignment.TopStart).statusBarsPadding().padding(start = 20.dp, end = 20.dp, top = 64.dp).graphicsLayer { alpha = calm })
        Column(
            Modifier.align(Alignment.BottomCenter).widthIn(max = 720.dp).padding(horizontal = 16.dp).padding(bottom = LocalBottomBarHeight.current),
            Arrangement.spacedBy(8.dp),
        ) {
            Row(Modifier.graphicsLayer { alpha = calm }, Arrangement.spacedBy(14.dp), Alignment.Bottom) {
                ReelCaption(entry, showsTitle = !hasTopTitle, Modifier.weight(1f))
                ReelActions(item)
            }
            EpisodeBar(entry, state, model, Modifier.graphicsLayer { alpha = calm })
            engine?.let { ReelScrubber(it) { active -> isScrubbing = active } }
        }
    }
    if (engine != null) {
        val hasEnded = engine.state.collectAsStateWithLifecycle().value.hasEnded
        LaunchedEffect(hasEnded) { if (hasEnded) model.advance(entry.id) }
        if (isFull) FullScreenVideo(engine) { isFull = false }
    }
}

@Composable
private fun BoxScope.Picture(item: FeedItem, engine: PlayerEngine?, lift: Dp) {
    val isTall = item.ratio < 0.7f
    val frame = if (isTall) Modifier.fillMaxSize() else Modifier.align(Alignment.Center).offset(y = -lift).aspectRatio(item.ratio)
    Box(frame) {
        RemoteImage(item.thumbUrl, Modifier.fillMaxSize())
        engine?.let {
            VideoSurface(it, Modifier.fillMaxSize(), fills = isTall)
            Captions(it, Modifier.align(Alignment.BottomCenter).padding(bottom = if (isTall) LocalBottomBarHeight.current + 190.dp else 6.dp), Type.subheadline.semibold)
        }
    }
}

@Composable
private fun BoxScope.FullScreenButton(ratio: Float, calm: Float, onExpand: () -> Unit) {
    // 영상 바로 아래에 놓인다. 영상과 같은 높이의 빈 자리를 두 배로 잡아 가운데 정렬로 맞춘다.
    Column(Modifier.align(Alignment.Center).offset(y = -lift).fillMaxWidth().graphicsLayer { alpha = calm }, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.heightIn(min = 60.dp))
        Box(Modifier.fillMaxWidth().aspectRatio(ratio))
        Row(
            Modifier.pressable(onClick = onExpand).padding(vertical = 10.dp).background(Theme.veil(0.16f), CircleShape).padding(horizontal = 14.dp, vertical = 9.dp),
            Arrangement.spacedBy(6.dp),
            Alignment.CenterVertically,
        ) {
            GlyphIcon(Glyph.Expand, size = 14.dp, tint = Color.White)
            Text("전체 화면", style = Type.footnote.semibold, color = Color.White)
        }
    }
}

/** 한 번 두드리면 멈춤, 두 번은 좋아요, 0.35초 넘게 누르고 있는 동안은 2배속. 넘기는 손짓은 가로채지 않는다. */
private fun Modifier.reelGestures(engine: PlayerEngine?, onDoubleTap: () -> Unit): Modifier = this
    .pointerInput(engine, onDoubleTap) { detectTapGestures(onDoubleTap = { onDoubleTap() }, onLongPress = {}, onTap = { engine?.togglePlay() }) }
    .pointerInput(engine) {
        awaitEachGesture {
            awaitFirstDown(requireUnconsumed = false)
            val released = withTimeoutOrNull(HOLD_MS) { waitForUpOrCancellation() ?: Unit }
            if (released != null) return@awaitEachGesture
            engine?.setFast(true)
            do {
                val event = awaitPointerEvent()
            } while (event.changes.any { it.pressed })
            engine?.setFast(false)
        }
    }

private const val HOLD_MS = 350L

/** 영상 가운데에 잠깐씩 뜨는 것: 멈춤, 2배속, 불러오는 중, 재생을 가로막는 안내. */
@Composable
private fun BoxScope.ReelStatus(engine: PlayerEngine) {
    val state by engine.state.collectAsStateWithLifecycle()
    val paused by animateFloatAsState(if (state.isReady && !state.isPlaying && !state.hasEnded) 1f else 0f, tween(150), label = "paused")
    Box(
        Modifier.align(Alignment.Center).graphicsLayer {
            alpha = paused
            scaleX = 1.3f - 0.3f * paused
            scaleY = scaleX
        }.background(Color.Black.copy(alpha = 0.35f), CircleShape).padding(24.dp),
    ) { GlyphIcon(Glyph.Play, size = 40.dp, tint = Color.White, filled = true) }
    if (state.phase == PlayerPhase.Loading || (state.isPlaying && state.isBuffering)) Spinner(Modifier.align(Alignment.Center))
    if (state.isFast) {
        Row(
            Modifier.align(Alignment.TopCenter).statusBarsPadding().padding(top = 72.dp).background(Color.Black.copy(alpha = 0.5f), CircleShape).padding(horizontal = 14.dp, vertical = 8.dp),
            Arrangement.spacedBy(6.dp),
            Alignment.CenterVertically,
        ) {
            GlyphIcon(Glyph.Fast, size = 15.dp, tint = Color.White, filled = true)
            Text("2배속", style = Type.footnote.bold, color = Color.White)
        }
    }
    PlayerGate(engine)
}

@Composable
private fun BoxScope.HeartBurst(trigger: Int) {
    val shown = remember { Animatable(0f) }
    val current by rememberUpdatedState(trigger)
    LaunchedEffect(current) {
        if (current == 0) return@LaunchedEffect
        shown.snapTo(0f)
        shown.animateTo(1f, spring(Spring.DampingRatioMediumBouncy, Spring.StiffnessMedium))
        shown.animateTo(0f, tween(300))
    }
    GlyphIcon(
        Glyph.Heart,
        Modifier.align(Alignment.Center).graphicsLayer {
            alpha = shown.value.coerceIn(0f, 1f)
            scaleX = 0.4f + 0.6f * shown.value
            scaleY = scaleX
        },
        size = 120.dp,
        tint = Theme.brandBright,
        filled = true,
    )
}
