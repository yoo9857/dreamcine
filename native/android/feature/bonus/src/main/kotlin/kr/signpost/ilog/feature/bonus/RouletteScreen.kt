package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlin.random.Random
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch
import kotlinx.coroutines.supervisorScope
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.shared.LocalStores

/** 하루 한 번 무료로 돌리는 룰렛. 결과는 서버가 정하고, 확률은 늘 보인다. */
@Composable
fun RouletteScreen() {
    val store = LocalStores.current.rewards
    val state by store.state.collectAsStateWithLifecycle()
    LaunchedEffect(store) { if (state.rewards == null) store.refresh() }
    FloatingBarScreen(LocalRouter.current::back, Modifier.background(Theme.background), title = "행운 룰렛", actions = { state.rewards?.let { Purse(it.balance) } }) {
        Image(painterResource(DesignR.drawable.art_stage), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        state.rewards?.let { Game(it) }
    }
}

/** 판이 지금 어디까지 왔는가. */
internal sealed interface Turn {
    data object Ready : Turn

    data object Spinning : Turn

    data class Won(val slot: Int?, val points: Int) : Turn

    /** 오늘 몫을 이미 썼다. */
    data object Spent : Turn
}

private const val BIG = 100

@Composable
private fun Game(rewards: Rewards) {
    val store = LocalStores.current.rewards
    val router = LocalRouter.current
    val scope = rememberCoroutineScope()
    val feel = rememberWheelFeel()
    val slots = remember { rewards.roulette.slots }
    val spin = remember { WheelSpin(slots.size) }
    var turn by remember { mutableStateOf(if (rewards.roulette.spunToday) Turn.Spent else Turn.Ready) }
    LaunchedEffect(spin) { snapshotFlow { spin.pins }.drop(1).collect { feel.pin() } }

    fun play() {
        if (turn != Turn.Ready) return
        turn = Turn.Spinning
        scope.launch {
            try {
                val claim = supervisorScope {
                    val answer = async { store.spinRoulette() }
                    spin.runUp()
                    val cruise = launch { spin.cruise() }
                    try {
                        answer.await()
                    } finally {
                        cruise.cancel()
                    }
                }
                try {
                    claim.slotIndex?.let { spin.land(it, Random.nextDouble(-0.26, 0.26).toFloat()) }
                    turn = Turn.Won(claim.slotIndex, claim.points)
                    feel.won(claim.points >= BIG)
                } finally {
                    // 도는 도중에 화면을 떠나도 받은 것은 지갑에 보인다.
                    store.apply(claim.rewards)
                }
            } catch (error: ApiError) {
                spin.giveUp()
                turn = Turn.Ready
                router.say(error)
            }
        }
    }

    val now = turn
    val lights = when (now) {
        Turn.Spinning -> Lights.Racing
        is Turn.Won -> Lights.Winning
        else -> Lights.Calm
    }
    BoxWithConstraints(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(top = floatingBarHeight)) {
        val isWide = maxWidth > maxHeight
        val side = if (isWide) minOf(maxHeight - 12.dp, maxWidth * 0.48f) else minOf(maxWidth - 32.dp, maxHeight * 0.52f, 420.dp)
        val wheel = @Composable { Wheel(slots, spin, lights, (now as? Turn.Won)?.slot, Modifier.size(side).flickable(now == Turn.Ready, spin, ::play)) }
        if (isWide) {
            Row(Modifier.fillMaxSize().padding(horizontal = 24.dp), Arrangement.spacedBy(32.dp), Alignment.CenterVertically) {
                wheel()
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState()), Arrangement.spacedBy(16.dp), Alignment.CenterHorizontally) {
                    Headline(now, slots.maxOfOrNull { it.points } ?: 0)
                    Odds(slots, (now as? Turn.Won)?.points)
                    Action(now, ::play, router::back)
                }
            }
        } else {
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).heightIn(min = maxHeight).padding(horizontal = 16.dp).padding(bottom = 14.dp), Arrangement.SpaceBetween, Alignment.CenterHorizontally) {
                Headline(now, slots.maxOfOrNull { it.points } ?: 0)
                wheel()
                Column(Modifier.widthIn(max = 480.dp).padding(top = 14.dp), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) {
                    Odds(slots, (now as? Turn.Won)?.points)
                    Action(now, ::play, router::back)
                }
            }
        }
        if (now is Turn.Won) CoinBurst(if (now.points >= BIG) 46 else 20, from = if (isWide) 0.5f else 0.46f)
    }
}

/** 지금 가진 크레딧. 판이 멈춘 뒤에 늘어난다. */
@Composable
private fun Purse(balance: Int) {
    Row(Modifier.padding(vertical = 6.dp).background(Theme.veil(0.12f), CircleShape).heightIn(min = 36.dp).padding(horizontal = 13.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) {
        GlyphIcon(Glyph.Credit, size = 17.dp, tint = Theme.brand, filled = true, mark = Color.White)
        Text(numbers.format(balance), style = Type.subheadline.bold.tabular)
    }
}
