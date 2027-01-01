package kr.signpost.ilog.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.snapping.SnapPosition
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.chrisbanes.haze.HazeInput
import dev.chrisbanes.haze.HazeState
import dev.chrisbanes.haze.blur.HazeBlurStyle
import dev.chrisbanes.haze.blur.HazeColorEffect
import dev.chrisbanes.haze.blur.hazeBlur
import dev.chrisbanes.haze.hazeSource
import dev.chrisbanes.haze.rememberHazeState

/** 떠 있는 탭 막대가 가리는 높이. 스크롤 화면은 끝에 이만큼을 비운다. */
val LocalBottomBarHeight = compositionLocalOf { 0.dp }

/** 뒤가 흐리게 비치는 유리 면. 흐림을 그릴 수 없는 기기에서는 짙은 면으로 바뀐다. */
fun Modifier.glass(state: HazeState, shape: Shape = CircleShape): Modifier =
    clip(shape).hazeBlur(HazeInput.Sources(state), glassStyle).border(0.5.dp, Theme.veil(0.14f), shape)

private val glassStyle = HazeBlurStyle {
    backgroundColor(Theme.background)
    blurRadius(26.dp)
    noiseFactor(0f)
    colorEffects(listOf(HazeColorEffect.tint(Theme.overlay.copy(alpha = 0.6f))))
    fallbackColorEffect(HazeColorEffect.tint(Theme.overlay.copy(alpha = 0.96f)))
}

@Composable
fun SectionHeader(title: String, modifier: Modifier = Modifier, action: String? = null, onAction: () -> Unit = {}) {
    Row(modifier.fillMaxWidth().padding(horizontal = Theme.gutter).heightIn(min = 32.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Text(title, Modifier.weight(1f).semantics { heading() }, style = Type.title3)
        if (action != null) {
            Box(Modifier.heightIn(min = 48.dp).pressable(onClick = onAction), Alignment.CenterEnd) { Text(action, style = Type.subheadline, color = Theme.muted) }
        }
    }
}

/** 옆으로 넘기는 선반. 한 칸씩 딱 맞게 멈춘다. */
@Composable
fun Shelf(modifier: Modifier = Modifier, spacing: Dp = 14.dp, content: LazyListScope.() -> Unit) {
    val state = rememberLazyListState()
    LazyRow(
        modifier.fillMaxWidth(),
        state,
        PaddingValues(horizontal = Theme.gutter),
        horizontalArrangement = Arrangement.spacedBy(spacing),
        flingBehavior = rememberSnapFlingBehavior(state, SnapPosition.Start),
        content = content,
    )
}

/**
 * 탭 위에 열리는 화면의 틀. 내용은 화면 끝까지 차고, 뒤로 가기와 더보기는 유리 단추로 떠 있다.
 * [title] 이 있으면 가운데에 놓고, 내용이 그 아래로 지나가도 읽히게 위쪽을 어둡게 한다.
 */
@Composable
fun FloatingBarScreen(
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    title: String? = null,
    actions: @Composable RowScope.(HazeState) -> Unit = {},
    content: @Composable BoxScope.() -> Unit,
) {
    val haze = rememberHazeState()
    Box(modifier.fillMaxSize()) {
        Box(Modifier.fillMaxSize().hazeSource(haze), content = content)
        if (title != null) {
            Box(Modifier.fillMaxWidth().background(Theme.fade(0f to Theme.background, 0.7f to Theme.background.copy(alpha = 0.85f), 1f to Theme.background.copy(alpha = 0f))).statusBarsPadding().padding(bottom = 76.dp))
        }
        Row(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 12.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            GlassButton(Glyph.ChevronLeft, "뒤로", haze, onBack)
            Text(title.orEmpty(), Modifier.weight(1f).padding(horizontal = 8.dp), style = Type.headline, textAlign = TextAlign.Center, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(Modifier.heightIn(min = 48.dp).widthIn(min = 48.dp)) { actions(haze) }
        }
    }
}

/** [FloatingBarScreen] 의 떠 있는 줄이 차지하는 높이. */
val floatingBarHeight = 60.dp

@Composable
fun GlassButton(glyph: Glyph, description: String, haze: HazeState, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Box(modifier.heightIn(min = 48.dp).pressable(onClick = onClick), Alignment.Center) {
        Box(Modifier.glass(haze).padding(11.dp)) { GlyphIcon(glyph, size = 22.dp, description = description) }
    }
}
