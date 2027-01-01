package kr.signpost.ilog.shared

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.tabular

/** 얇게 보이지만 잡는 자리는 넉넉한 재생 막대. 끄는 동안 시각을 크게 보여 주고, 놓을 때 한 번만 옮긴다. */
@Composable
fun SeekBar(engine: PlayerEngine, modifier: Modifier = Modifier, showsKnob: Boolean = false, showsTime: Boolean = true, onScrub: (Boolean) -> Unit = {}) {
    val state by engine.state.collectAsStateWithLifecycle()
    val position by engine.position.collectAsStateWithLifecycle()
    var dragged by remember { mutableStateOf<Float?>(null) }
    val scrub by rememberUpdatedState(onScrub)
    val total = state.durationMs
    val shown = dragged ?: if (total > 0) (position.toFloat() / total).coerceIn(0f, 1f) else 0f
    val thick by animateDpAsState(if (dragged == null) 3.dp else 8.dp, label = "bar")

    fun finish() {
        dragged?.let { engine.seek((it * total).toLong()) }
        dragged = null
        scrub(false)
    }

    Box(
        modifier.fillMaxWidth().height(28.dp)
            .semantics {
                contentDescription = "재생 위치"
                stateDescription = "${Format.duration((position / 1000).toInt())} / ${Format.duration((total / 1000).toInt())}"
                progressBarRangeInfo = ProgressBarRangeInfo(shown, 0f..1f)
                setProgress {
                    engine.seek((it * total).toLong())
                    true
                }
            }
            .pointerInput(engine, total) { detectTapGestures { engine.seek((it.x / size.width * total).toLong()) } }
            .pointerInput(engine, total) {
                detectHorizontalDragGestures(
                    onDragStart = {
                        dragged = (it.x / size.width).coerceIn(0f, 1f)
                        scrub(true)
                    },
                    onDragEnd = ::finish,
                    onDragCancel = ::finish,
                ) { change, _ -> dragged = (change.position.x / size.width).coerceIn(0f, 1f) }
            }
            .drawBehind {
                val bar = thick.toPx()
                val top = Offset(0f, (size.height - bar) / 2)
                drawRoundRect(Color.White.copy(alpha = 0.3f), top, Size(size.width, bar), CornerRadius(bar))
                drawRoundRect(if (showsKnob) Theme.brandBright else Color.White, top, Size(size.width * shown, bar), CornerRadius(bar))
                if (showsKnob) drawCircle(Color.White, bar + 3.dp.toPx(), Offset(size.width * shown, size.height / 2))
            },
        Alignment.Center,
    ) {
        dragged?.takeIf { showsTime }?.let {
            Text(
                "${Format.duration((it * total / 1000).toInt())} / ${Format.duration((total / 1000).toInt())}",
                Modifier.offset(y = (-44).dp).background(Color.Black.copy(alpha = 0.5f), CircleShape),
                style = Type.title2.tabular,
                color = Color.White,
                softWrap = false,
            )
        }
    }
}
