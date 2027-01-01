package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.model.MemberTier
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.heavy
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.shared.color

/** 다섯 등급을 잇는 길과, 고른 등급의 카드. 길을 누르거나 카드를 넘기면 둘이 함께 움직인다. */
@Composable
internal fun TierSection(state: PagerState, modifier: Modifier = Modifier) {
    Column(modifier, Arrangement.spacedBy(14.dp)) {
        LimitedFontScale { TierTrack(state) }
        HorizontalPager(state, contentPadding = PaddingValues(start = Theme.gutter, end = 36.dp), pageSpacing = 10.dp) { LimitedFontScale { TierCard(MemberTier.entries[it]) } }
    }
}

@Composable
private fun TierTrack(state: PagerState) {
    val scope = rememberCoroutineScope()
    val tiers = MemberTier.entries
    val chosen = state.targetPage
    Row(
        Modifier.padding(horizontal = 10.dp).fillMaxWidth().drawBehind {
            // 첫 점과 마지막 점의 가운데를 잇는다. 채워진 만큼은 손가락을 따라 바로 움직인다.
            val step = size.width / tiers.size
            val y = DOT_LINE.toPx()
            val at = (state.currentPage + state.currentPageOffsetFraction).coerceIn(0f, tiers.lastIndex.toFloat())
            drawLine(Theme.veil(0.12f), Offset(step / 2, y), Offset(size.width - step / 2, y), 3.dp.toPx(), StrokeCap.Round)
            drawLine(Brush.horizontalGradient(tiers.map { it.color }, step / 2, size.width - step / 2), Offset(step / 2, y), Offset(step / 2 + step * at, y), 3.dp.toPx(), StrokeCap.Round)
        },
    ) {
        tiers.forEachIndexed { index, tier ->
            val isChosen = index == chosen
            val dot by animateDpAsState(if (isChosen) 18.dp else if (index < chosen) 9.dp else 7.dp, label = "dot")
            val fill by animateColorAsState(if (index <= chosen) tier.color else Theme.muted, label = "fill")
            Column(
                Modifier.weight(1f).pressable(role = Role.Tab) { scope.launch { state.animateScrollToPage(index) } }.semantics { selected = isChosen }.padding(top = 4.dp, bottom = 4.dp),
                Arrangement.spacedBy(2.dp),
                Alignment.CenterHorizontally,
            ) {
                Box(Modifier.size(24.dp), Alignment.Center) {
                    Box(Modifier.size(dot).background(fill, CircleShape), Alignment.Center) {
                        if (isChosen) Box(Modifier.size(7.dp).background(Theme.background, CircleShape))
                    }
                }
                Text(tier.label, style = if (isChosen) Type.caption.bold else Type.caption, color = if (isChosen) tier.color else Theme.muted, maxLines = 1)
                Text(if (index == 0) "시작" else short(TierPolicy.minimumPoints(tier)), style = Type.caption2.tabular, color = Theme.muted)
            }
        }
    }
}

private val DOT_LINE = 16.dp

private fun short(points: Int) = when {
    points >= 10_000 -> "${if (points % 10_000 == 0) "${points / 10_000}" else "${points / 10_000.0}"}만"
    else -> numbers.format(points)
}

@Composable
private fun TierCard(tier: MemberTier) {
    val shape = RoundedCornerShape(18.dp)
    val back = Brush.linearGradient(listOf(tier.color.copy(alpha = 0.22f).compositeOver(Theme.elevated), tier.color.copy(alpha = 0.05f).compositeOver(Theme.elevated)))
    Box(Modifier.fillMaxWidth().clip(shape).background(back).border(1.dp, tier.color.copy(alpha = 0.3f), shape)) {
        GlyphIcon(Glyph.Verified, Modifier.align(Alignment.TopEnd).offset(x = 26.dp, y = (-22).dp), size = 128.dp, tint = tier.color.copy(alpha = if (tier.hasBadge) 0.13f else 0.05f))
        Column(Modifier.padding(horizontal = 18.dp, vertical = 16.dp), Arrangement.spacedBy(4.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(tier.label, style = Type.title2.heavy, color = tier.color)
                Text(if (tier == MemberTier.Bronze) "시작 등급" else "${numbers.format(TierPolicy.minimumPoints(tier))}점부터", style = Type.footnote.semibold.tabular, color = Theme.text)
            }
            Text(tier.tagline, style = Type.footnote, color = Theme.secondary)
            Divider(Modifier.padding(top = 12.dp, bottom = 10.dp))
            val (uploads, series) = TierPolicy.allowance(tier)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Benefit("이름 옆 배지", Modifier.weight(1f)) {
                    Text("내 이름", style = Type.subheadline.bold)
                    if (tier.hasBadge) GlyphIcon(Glyph.Verified, size = 16.dp, tint = tier.color, filled = true) else Text("없음", style = Type.footnote, color = Theme.muted)
                }
                Benefit("작품 올리기", Modifier.weight(1f)) { Text("1시간 ${uploads}편", style = Type.subheadline.bold.tabular) }
                Benefit("가질 수 있는 시리즈", Modifier.weight(1.15f)) { Text("${series}개", style = Type.subheadline.bold.tabular) }
            }
        }
    }
}

@Composable
private fun Benefit(label: String, modifier: Modifier, value: @Composable () -> Unit) {
    Column(modifier.semantics(mergeDescendants = true) {}, Arrangement.spacedBy(3.dp)) {
        Text(label, style = Type.caption2, color = Theme.muted, maxLines = 2)
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) { value() }
    }
}

/** 웹의 등급 안내와 같은 말이다. (`apps/web/src/content/member-tier-guide.ts`) */
private val MemberTier.tagline
    get() = when (this) {
        MemberTier.Bronze -> "모든 회원의 시작 등급"
        MemberTier.Silver -> "꾸준히 보고 만드는 회원"
        MemberTier.Gold -> "작품과 관객이 쌓인 크리에이터"
        MemberTier.Platinum -> "플랫폼을 이끄는 크리에이터"
        MemberTier.Diamond -> "두 개 이상의 축에서 정점에 오른 크리에이터"
    }
