package kr.signpost.ilog.designsystem

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.Velocity
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

private val slide = spring(Spring.DampingRatioNoBouncy, 480f, IntOffset(1, 1))
private val shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp)

/**
 * 놓인 자리 안에서만 올라오는 창. 화면 전체를 덮는 창과 달리 위에 있는 영상은 가려지지도 어두워지지도 않는다.
 * 뒤로 가기, 닫기 단추, 아래로 끌기로 닫는다. 목록이 맨 위에 있을 때 더 끌어내려도 닫힌다.
 */
@Composable
fun SlidePanel(isOpen: Boolean, onClose: () -> Unit, title: String, modifier: Modifier = Modifier, count: String? = null, content: @Composable ColumnScope.() -> Unit) {
    val close by rememberUpdatedState(onClose)
    AnimatedVisibility(isOpen, modifier, slideInVertically(slide) { it }, slideOutVertically(slide) { it }, "panel") {
        val drag = remember { PanelDrag { close() } }
        Column(
            Modifier
                .fillMaxSize()
                .onSizeChanged { drag.height = it.height.toFloat() }
                .offset { IntOffset(0, drag.offset.roundToInt()) }
                .clip(shape)
                .background(Theme.elevated)
                .nestedScroll(drag)
                .draggable(rememberDraggableState(drag::by), Orientation.Vertical, onDragStopped = { drag.settle(it) })
                .semantics { paneTitle = title },
        ) {
            Box(Modifier.align(Alignment.CenterHorizontally).padding(top = 8.dp).size(34.dp, 4.dp).background(Theme.veil(0.22f), CircleShape))
            Row(Modifier.fillMaxWidth().padding(start = Theme.gutter, end = 6.dp), Arrangement.spacedBy(7.dp), Alignment.CenterVertically) {
                Text(title, Modifier.semantics { heading() }, style = Type.headline)
                Text(count.orEmpty(), Modifier.weight(1f), style = Type.subheadline.tabular, color = Theme.muted)
                GlyphButton(Glyph.Close, "$title 닫기", close, size = 20.dp, tint = Theme.secondary)
            }
            content()
        }
    }
    BackHandler(isOpen, onClose)
}

/** 창을 끌어내린 거리. 목록이 다 쓰지 않은 움직임도 여기로 모인다. */
private class PanelDrag(private val onClose: () -> Unit) : NestedScrollConnection {
    var offset by mutableFloatStateOf(0f)
        private set
    var height = 0f

    fun by(delta: Float) {
        offset = (offset + delta).coerceAtLeast(0f)
    }

    /** 넷 가운데 하나만큼 내렸거나 빠르게 쓸어내리면 닫고, 아니면 제자리로 돌아간다. */
    suspend fun settle(velocity: Float) {
        if (offset == 0f) return
        if (velocity > FAST || (velocity > -FAST && offset > height / 4)) onClose() else animate(offset, 0f, velocity) { value, _ -> offset = value.coerceAtLeast(0f) }
    }

    /** 내려온 창을 다시 올리는 움직임은 목록보다 창이 먼저 쓴다. */
    override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
        if (offset == 0f || available.y >= 0f) return Offset.Zero
        val before = offset
        by(available.y)
        return Offset(0f, offset - before)
    }

    override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
        // 손을 뗀 뒤 미끄러지던 목록이 맨 위에 닿았다고 창이 닫히면 안 된다.
        if (source != NestedScrollSource.UserInput || available.y <= 0f) return Offset.Zero
        by(available.y)
        return Offset(0f, available.y)
    }

    override suspend fun onPreFling(available: Velocity): Velocity {
        if (offset == 0f) return Velocity.Zero
        settle(available.y)
        return available
    }

    private companion object {
        const val FAST = 1400f
    }
}
