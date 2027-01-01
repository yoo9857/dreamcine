package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.model.Boost
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.Sheet

/** 지금 가진 크레딧과, 그것으로 몇 편을 볼 수 있는지. 이 화면에서 가장 먼저 읽힌다. */
@Composable
internal fun WalletPanel(rewards: Rewards, isMember: Boolean, onVip: () -> Unit, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    Panel(modifier) {
        if (isMember) {
            Row(Modifier.padding(start = 16.dp, end = 8.dp, top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Row(Modifier.weight(1f), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                    Text("내 크레딧", style = Type.footnote, color = Theme.secondary)
                    rewards.boost?.let { LimitedFontScale { BoostTag(it) } }
                }
                Row(Modifier.pressable { router.open(Route.CreditHistory) }.heightIn(min = 44.dp).padding(horizontal = 8.dp), Arrangement.spacedBy(2.dp), Alignment.CenterVertically) {
                    Text("내역", style = Type.footnote, color = Theme.muted)
                    GlyphIcon(Glyph.ChevronRight, size = 13.dp, tint = Theme.muted)
                }
            }
            Balance(rewards)
        } else {
            Row(Modifier.padding(16.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
                    Text("처음 ${rewards.freeEpisodesLeft}편은 무료예요", style = Type.title3)
                    Text("그다음부터 한 편에 ${rewards.episodeCost} 크레딧을 써요. 크레딧은 매일 무료로 모아요.", style = Type.footnote, color = Theme.secondary)
                    Pill("로그인", isPrimary = true) { router.sheet = Sheet.SignIn }
                }
                Coins()
            }
        }
        Divider()
        Row(Modifier.padding(horizontal = 16.dp, vertical = 13.dp), Arrangement.spacedBy(10.dp)) {
            Fact("무료 시청", "${rewards.freeEpisodesLeft}편 남음", Modifier.weight(1f))
            Fact("한 편 보기", "${rewards.episodeCost} 크레딧", Modifier.weight(1f))
            if (isMember) Fact("볼 수 있는 작품", if (rewards.vip.isActive) "무제한" else "${rewards.openable}편", Modifier.weight(1.2f)) else Fact("한 번 열면", "계속 보기", Modifier.weight(1.2f))
        }
        if (rewards.vip.isActive) VipBand(onVip)
    }
}

@Composable
private fun Balance(rewards: Rewards) {
    // 크레딧이 늘면 동전이 한 번 튀어 어디에 쌓였는지 알린다.
    val bounce = remember { Animatable(1f) }
    var before by remember { mutableIntStateOf(rewards.balance) }
    LaunchedEffect(rewards.balance) {
        val isGain = rewards.balance > before
        before = rewards.balance
        if (isGain) {
            bounce.animateTo(1.12f, tween(140))
            bounce.animateTo(1f, spring(Spring.DampingRatioMediumBouncy, Spring.StiffnessMedium))
        }
    }
    val shown by animateIntAsState(rewards.balance, tween(700), label = "balance")
    Column(Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp), Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) {
                FlowRow(Modifier.clearAndSetSemantics { contentDescription = "${rewards.balance} 크레딧" }, Arrangement.spacedBy(5.dp)) {
                    Text(numbers.format(shown), Modifier.alignByBaseline(), style = Type.display.tabular)
                    Text("크레딧", Modifier.alignByBaseline(), style = Type.headline)
                }
                rewards.earnedToday?.let {
                    Text(if (it > 0) "오늘 +${numbers.format(it)}" else "오늘은 아직 안 모았어요", style = Type.subheadline.semibold.tabular, color = if (it > 0) Theme.vip else Theme.muted)
                }
            }
            Coins(Modifier.graphicsLayer {
                scaleX = bounce.value
                scaleY = bounce.value
            })
        }
        Gauge(EpisodeGauge.of(rewards))
    }
}

/** 한 편 값까지 얼마나 왔는가. 막대 끝의 재생 표시가 목표이고, 한 편 값이 모이면 켜진다. */
@Composable
private fun Gauge(gauge: EpisodeGauge) {
    val filled by animateFloatAsState(gauge.filled, tween(700), label = "filled")
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(Modifier.fillMaxWidth(), Alignment.CenterStart) {
            Box(Modifier.fillMaxWidth().padding(end = 14.dp).height(10.dp).background(Theme.veil(0.1f), CircleShape)) {
                Box(Modifier.fillMaxWidth(filled).fillMaxHeight().background(Theme.brandBright, CircleShape))
            }
            Box(Modifier.align(Alignment.CenterEnd).size(28.dp).background(if (gauge.isReached) Theme.brand else Theme.overlay, CircleShape).border(2.dp, Theme.elevated, CircleShape), Alignment.Center) {
                GlyphIcon(Glyph.Play, size = 13.dp, tint = if (gauge.isReached) Color.White else Theme.muted, filled = true)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(gauge.goal, Modifier.weight(1f), style = Type.footnote.semibold.tabular)
            gauge.count?.let { Text(it, style = Type.footnote.tabular, color = Theme.secondary) }
        }
    }
}

/** 새로 온 사람의 두 배 기간. 며칠 남았는지가 먼저 읽히게 한다. */
@Composable
private fun BoostTag(boost: Boost) {
    Text(
        "신규 ${boost.multiplier}배 · ${boost.daysLeft()}일 남음",
        Modifier.background(Theme.vip.copy(alpha = 0.16f), CircleShape).padding(horizontal = 9.dp, vertical = 3.dp),
        style = Type.caption2.semibold.tabular,
        color = Theme.vip,
        maxLines = 1,
    )
}

/** 서버에서 크레딧 제도를 켜지 않은 동안의 안내. */
@Composable
internal fun AllFree(modifier: Modifier = Modifier) {
    Panel(modifier) {
        Column(Modifier.padding(16.dp), Arrangement.spacedBy(3.dp)) {
            Text("지금은 모든 작품이 무료예요", style = Type.title3)
            Text("드라마와 영화를 끝까지 마음껏 보세요.", style = Type.footnote, color = Theme.secondary)
        }
    }
}

@Composable
private fun Fact(label: String, value: String, modifier: Modifier) {
    Column(modifier.semantics(mergeDescendants = true) {}, Arrangement.spacedBy(3.dp)) {
        Text(label, style = Type.caption2, color = Theme.muted, maxLines = 2)
        Text(value, style = Type.subheadline.bold.tabular, maxLines = 2)
    }
}
