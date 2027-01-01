package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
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
import kr.signpost.ilog.designsystem.heavy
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
    val cost = maxOf(1, rewards.episodeCost)
    val rest = rewards.balance % cost
    // 딱 한 편 값이 모였을 때 막대가 비어 보이면 안 된다.
    val filled by animateFloatAsState(if (rest == 0 && rewards.balance > 0) 1f else rest.toFloat() / cost, tween(700), label = "filled")
    val note = when {
        rewards.vip.isActive -> "VIP라서 쓰지 않고 모두 볼 수 있어요"
        rewards.balance < cost -> "${rewards.toNextEpisode} 더 모으면 한 편을 볼 수 있어요"
        else -> "${rewards.toNextEpisode} 더 모으면 한 편 더 볼 수 있어요"
    }
    Row(Modifier.padding(start = 16.dp, end = 12.dp, bottom = 16.dp), Arrangement.spacedBy(16.dp), Alignment.CenterVertically) {
        Column(Modifier.weight(1f), Arrangement.spacedBy(9.dp)) {
            Text(numbers.format(shown), Modifier.clearAndSetSemantics { contentDescription = "${rewards.balance} 크레딧" }, style = Type.largeTitle.heavy.tabular)
            Box(Modifier.fillMaxWidth().height(6.dp).background(Theme.veil(0.09f), CircleShape)) {
                Box(Modifier.fillMaxWidth(filled).fillMaxHeight().background(Theme.brandBright, CircleShape))
            }
            Text(note, style = Type.footnote.tabular, color = Theme.secondary)
        }
        Coins(Modifier.graphicsLayer {
            scaleX = bounce.value
            scaleY = bounce.value
        })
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
