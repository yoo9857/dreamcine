package kr.signpost.ilog

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.Router

/** 화면을 오가는 다섯 자리. `marked` 는 받을 것이 있어 점을 찍어 둘 자리다. 좁은 화면에서는 아래의 막대, 넓은 화면에서는 왼쪽의 세로 막대로 놓인다. */
object TabBarDefaults {
    /** 시스템 막대는 뺀 값이다. */
    val height = 68.dp
    val railWidth = 84.dp

    /** 이보다 넓으면 엄지가 아래 가운데에 닿지 않는다. 가로로 돌린 휴대폰, 펼친 폴더블, 태블릿이 여기에 든다. */
    val railFrom = 600.dp

    internal val pillWidth = 60.dp
    internal val pillHeight = 32.dp
    internal val pillTop = 9.dp
    internal val railItem = 66.dp
}

private val AppTab.label
    get() = when (this) {
        AppTab.Recommend -> "추천"
        AppTab.QuickWatch -> "바로보기"
        AppTab.Home -> "홈"
        AppTab.Bonus -> "보너스"
        AppTab.Profile -> "프로필"
    }

private val AppTab.glyph
    get() = when (this) {
        AppTab.Recommend -> Glyph.Picks
        AppTab.QuickWatch -> Glyph.PlayBox
        AppTab.Home -> Glyph.Home
        AppTab.Bonus -> Glyph.Gift
        AppTab.Profile -> Glyph.Person
    }

@Composable
fun TabBar(router: Router, marked: AppTab?, modifier: Modifier = Modifier) {
    val shape = RoundedCornerShape(topStart = Theme.Radius.large, topEnd = Theme.Radius.large)
    LimitedFontScale {
        Row(
            modifier.fillMaxWidth().background(Theme.elevated, shape).border(0.5.dp, Brush.verticalGradient(listOf(Theme.veil(0.16f), Color.Transparent)), shape)
                .navigationBarsPadding().padding(horizontal = 8.dp).height(TabBarDefaults.height).pill(router.tab, isVertical = false).selectableGroup(),
        ) {
            AppTab.entries.forEach { TabItem(it, router, it == marked, Modifier.weight(1f).fillMaxHeight()) }
        }
    }
}

@Composable
fun TabRail(router: Router, marked: AppTab?, modifier: Modifier = Modifier) {
    LimitedFontScale {
        Box(
            modifier.fillMaxHeight().background(Theme.elevated).windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Start + WindowInsetsSides.Vertical)).width(TabBarDefaults.railWidth),
            Alignment.Center,
        ) {
            Column(Modifier.fillMaxWidth().pill(router.tab, isVertical = true).selectableGroup()) {
                AppTab.entries.forEach { TabItem(it, router, it == marked, Modifier.fillMaxWidth().height(TabBarDefaults.railItem)) }
            }
        }
    }
}

/** 고른 자리의 빨간 받침. 앞쪽 끝이 먼저 가고 뒤쪽 끝이 따라가, 옮겨 갈 때 한 번 늘어났다가 돌아온다. 그리기 단계에서만 움직인다. */
@Composable
private fun Modifier.pill(tab: AppTab, isVertical: Boolean): Modifier {
    val place = tab.ordinal.toFloat()
    val ahead by animateFloatAsState(place, spring(0.78f, 620f), label = "ahead")
    val behind by animateFloatAsState(place, spring(0.9f, 230f), label = "behind")
    val colors = listOf(lerp(Theme.brand, Theme.brandBright, 0.4f), Theme.brand)
    return drawBehind {
        val cell = (if (isVertical) size.height else size.width) / AppTab.entries.size
        val wide = TabBarDefaults.pillWidth.toPx()
        val high = TabBarDefaults.pillHeight.toPx()
        val from = minOf(ahead, behind) * cell
        val stretch = maxOf(ahead, behind) * cell - from
        val topLeft = if (isVertical) Offset((size.width - wide) / 2, from + TabBarDefaults.pillTop.toPx()) else Offset(from + (cell - wide) / 2, TabBarDefaults.pillTop.toPx())
        val extent = if (isVertical) Size(wide, high + stretch) else Size(wide + stretch, high)
        drawRoundRect(Brush.linearGradient(colors, topLeft, topLeft + Offset(extent.width, extent.height)), topLeft, extent, CornerRadius(high / 2))
    }
}

@Composable
private fun TabItem(tab: AppTab, router: Router, isMarked: Boolean, modifier: Modifier) {
    val haptic = LocalHapticFeedback.current
    val isSelected = tab == router.tab
    val color by animateColorAsState(if (isSelected) Color.White else Theme.muted, label = "color")
    val scale by animateFloatAsState(if (isSelected) 1.06f else 1f, spring(Spring.DampingRatioMediumBouncy, Spring.StiffnessMediumLow), label = "scale")
    Column(
        modifier.semantics(mergeDescendants = true) {
            selected = isSelected
            if (isMarked) stateDescription = "받을 보너스 있음"
        }.pressable(role = Role.Tab) {
            if (!isSelected) haptic.performHapticFeedback(HapticFeedbackType.SegmentTick)
            router.select(tab)
        }.padding(top = TabBarDefaults.pillTop),
        Arrangement.spacedBy(4.dp),
        Alignment.CenterHorizontally,
    ) {
        Box(Modifier.height(TabBarDefaults.pillHeight).graphicsLayer { scaleX = scale; scaleY = scale }, Alignment.Center) {
            // 고른 그림 안의 재생 삼각형은 받침과 같은 빨강이라 뚫린 것처럼 보인다.
            GlyphIcon(tab.glyph, size = 25.dp, tint = color, filled = isSelected, mark = if (isSelected) Theme.brand else color)
            if (isMarked && !isSelected) Box(Modifier.align(Alignment.TopEnd).offset(3.dp, 2.dp).size(9.dp).background(Theme.elevated, CircleShape).padding(1.5.dp).background(Theme.brandBright, CircleShape))
        }
        Text(tab.label, style = Type.caption2.semibold, color = color, maxLines = 1)
    }
}
