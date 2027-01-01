package kr.signpost.ilog.shared

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.delay
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.core.player.PlayerPhase
import kr.signpost.ilog.core.player.PlayerState
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Spinner
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular

private const val SKIP_MS = 10_000L
private val speeds = listOf(0.5f, 0.75f, 1f, 1.25f, 1.5f, 2f)

/** 영상 위의 조작부. 두드리면 나타나고 3초 뒤에 사라진다. 양옆을 두 번 두드리면 10초씩 건너뛴다. */
@Composable
fun PlayerControls(engine: PlayerEngine, isFull: Boolean, onToggleFull: () -> Unit, modifier: Modifier = Modifier, onBack: () -> Unit = onToggleFull) {
    val state by engine.state.collectAsStateWithLifecycle()
    var isShown by remember { mutableStateOf(false) }
    var isHeld by remember { mutableStateOf(false) }
    LaunchedEffect(isShown, isHeld, state.isPlaying) {
        if (!isShown || isHeld || !state.isPlaying) return@LaunchedEffect
        delay(3.seconds)
        isShown = false
    }
    Box(
        modifier.fillMaxSize()
            .semantics {
                onClick(if (isShown) "조작부 숨기기" else "조작부 보기") {
                    isShown = !isShown
                    true
                }
            }
            .pointerInput(engine) {
                detectTapGestures(
                    onDoubleTap = { engine.skip(if (it.x < size.width / 2) -SKIP_MS else SKIP_MS) },
                    onTap = { isShown = !isShown },
                )
            },
        Alignment.Center,
    ) {
        if (state.phase == PlayerPhase.Loading || (state.isBuffering && state.isPlaying)) Spinner()
        AnimatedVisibility(state.isReady && !state.isLocked && (isShown || !state.isPlaying), enter = fadeIn(), exit = fadeOut()) {
            Box(Modifier.fillMaxSize().background(veil).padding(horizontal = if (isFull) 28.dp else 0.dp, vertical = if (isFull) 14.dp else 0.dp)) {
                GlyphButton(Glyph.ChevronLeft, if (isFull) "전체 화면 닫기" else "뒤로", onBack, Modifier.align(Alignment.TopStart), size = 24.dp, tint = Color.White)
                PlaybackMenu(engine, Modifier.align(Alignment.TopEnd), onOpen = { isHeld = it })
                if (!state.isBuffering || !state.isPlaying) Transport(engine, state, isFull, Modifier.align(Alignment.Center))
                Column(Modifier.align(Alignment.BottomStart)) {
                    Row(Modifier.fillMaxWidth().padding(start = 14.dp).offset(y = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Clock(engine, state.durationMs)
                        Spacer(Modifier.weight(1f))
                        GlyphButton(if (isFull) Glyph.Collapse else Glyph.Expand, if (isFull) "전체 화면 닫기" else "전체 화면", onToggleFull, size = 17.dp, tint = Color.White)
                    }
                    SeekBar(engine, Modifier.padding(horizontal = 14.dp), showsKnob = true, showsTime = isFull) { isHeld = it }
                }
            }
        }
    }
}

/** 위아래의 글과 단추가 읽힐 만큼만 어둡게 한다. 가운데의 장면은 가리지 않는다. */
private val veil = Theme.fade(0f to Color.Black.copy(alpha = 0.55f), 0.45f to Color.Black.copy(alpha = 0.28f), 1f to Color.Black.copy(alpha = 0.7f))

/** 위치를 읽는 곳을 여기로 좁혀 조작부 전체가 1초에 네 번 다시 그려지지 않게 한다. */
@Composable
private fun Clock(engine: PlayerEngine, durationMs: Long) {
    val position by engine.position.collectAsStateWithLifecycle()
    Text(Format.duration((position / 1000).toInt()), style = Type.caption.semibold.tabular, color = Color.White)
    Text(" / ${Format.duration((durationMs / 1000).toInt())}", style = Type.caption.tabular, color = Theme.veil(0.65f))
}

@Composable
private fun Transport(engine: PlayerEngine, state: PlayerState, isFull: Boolean, modifier: Modifier) {
    val label = if (state.isPlaying) "멈춤" else if (state.hasEnded) "처음부터 다시 보기" else "재생"
    val side = if (isFull) 32.dp else 26.dp
    Row(modifier, Arrangement.spacedBy(if (isFull) 56.dp else 34.dp), Alignment.CenterVertically) {
        GlyphButton(Glyph.Back10, "10초 뒤로", { engine.skip(-SKIP_MS) }, size = side, tint = Color.White)
        GlyphButton(if (state.isPlaying) Glyph.Pause else Glyph.Play, label, engine::togglePlay, size = if (isFull) 50.dp else 38.dp, tint = Color.White, backSize = 56.dp, filled = true)
        GlyphButton(Glyph.Forward10, "10초 앞으로", { engine.skip(SKIP_MS) }, size = side, tint = Color.White)
    }
}

/** 화질, 배속, 자막. */
@Composable
private fun PlaybackMenu(engine: PlayerEngine, modifier: Modifier = Modifier, onOpen: (Boolean) -> Unit) {
    val state by engine.state.collectAsStateWithLifecycle()
    var isOpen by remember { mutableStateOf(false) }

    fun open(open: Boolean) {
        isOpen = open
        onOpen(open)
    }
    Box(modifier) {
        GlyphButton(Glyph.Tune, "재생 설정", { open(true) }, size = 19.dp, tint = Color.White)
        DropdownMenu(isOpen, { open(false) }, containerColor = Theme.overlay) {
            Heading("화질")
            Option("자동", state.quality == null) { engine.select(quality = null) }
            state.playback?.allowedRenditions.orEmpty().sortedByDescending { it.height }.forEach { Option(it.name, it == state.quality) { engine.select(it) } }
            HorizontalDivider(color = Theme.line)
            Heading("재생 속도")
            speeds.forEach { speed -> Option(if (speed == 1f) "보통" else "${"$speed".removeSuffix(".0")}배", speed == state.speed) { engine.setSpeed(speed) } }
            val tracks = state.playback?.subtitles.orEmpty()
            if (tracks.isNotEmpty()) {
                HorizontalDivider(color = Theme.line)
                Heading("자막")
                Option("끄기", state.subtitle == null) { engine.select(subtitle = null) }
                tracks.forEach { track -> Option(track.label + if (track.isAutoGenerated) " (자동 생성)" else "", track == state.subtitle) { engine.select(track) } }
            }
        }
    }
}

@Composable
private fun Heading(text: String) {
    Text(text, Modifier.padding(start = 12.dp, top = 10.dp, bottom = 4.dp), style = Type.caption.semibold, color = Theme.muted)
}

@Composable
private fun Option(label: String, isSelected: Boolean, onSelect: () -> Unit) {
    DropdownMenuItem({ Text(label, style = Type.subheadline) }, onSelect, trailingIcon = { if (isSelected) GlyphIcon(Glyph.Check, size = 17.dp, tint = Theme.brandBright) })
}
