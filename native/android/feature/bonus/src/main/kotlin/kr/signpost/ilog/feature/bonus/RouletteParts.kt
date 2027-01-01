package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.abs
import kotlin.math.atan2
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.model.Roulette
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.heavy
import kr.signpost.ilog.designsystem.tabular

/** 이보다 세게 밀거나(초당 각도), 이만큼 당겼다 놓으면 돈다. */
private const val FLICK = 140f
private const val PULL = -24f

/** 바퀴를 손으로 잡아 돌린다. 튕기거나, 활시위처럼 뒤로 당겼다 놓으면 [onFlick] 이다. */
@Composable
internal fun Modifier.flickable(isEnabled: Boolean, spin: WheelSpin, onFlick: () -> Unit): Modifier {
    val scope = rememberCoroutineScope()
    val flick by rememberUpdatedState(onFlick)
    if (!isEnabled) return this
    return pointerInput(spin) {
        val tracker = VelocityTracker()
        var at = Offset.Zero
        var pulled = 0f
        fun turnOf(point: Offset) = Math.toDegrees(atan2(point.y - size.height / 2.0, point.x - size.width / 2.0)).toFloat()
        detectDragGestures(
            onDragStart = {
                tracker.resetTracking()
                pulled = 0f
                at = it
            },
            onDragEnd = {
                val arm = at - Offset(size.width / 2f, size.height / 2f)
                val velocity = tracker.calculateVelocity()
                val turning = Math.toDegrees(((arm.x * velocity.y - arm.y * velocity.x) / arm.getDistanceSquared().coerceAtLeast(1f)).toDouble())
                if (abs(turning) > FLICK || pulled < PULL) flick()
            },
        ) { change, _ ->
            change.consume()
            tracker.addPosition(change.uptimeMillis, change.position)
            // 9시 방향을 넘을 때 각도가 한 바퀴 튀는 것을 막는다.
            val by = (turnOf(change.position) - turnOf(at) + 540) % 360 - 180
            at = change.position
            pulled += by
            scope.launch { spin.drag(by) }
        }
    }
}

/** 바퀴 위의 한마디. 당첨되면 받은 크레딧이 크게 올라간다. */
@Composable
internal fun Headline(turn: Turn, best: Int) {
    AnimatedContent(turn, transitionSpec = { fadeIn(tween(240)) + scaleIn(tween(320), 0.86f) togetherWith fadeOut(tween(120)) }, label = "headline") { now ->
        Column(Modifier.fillMaxWidth().heightIn(min = 104.dp).semantics { liveRegion = LiveRegionMode.Polite }, Arrangement.spacedBy(4.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
            if (now is Turn.Won) {
                Gain(now.points)
                Text(if (now.points == best) "최고 당첨이에요!" else "크레딧을 받았어요", style = Type.headline, textAlign = TextAlign.Center)
            } else {
                val (title, note) = when (now) {
                    Turn.Ready -> "오늘의 행운을 돌려 보세요" to "하루 한 번 무료, 최대 $best 크레딧"
                    Turn.Spinning -> "어디에 멈출까요?" to "바늘이 가리키는 만큼 받아요"
                    else -> "오늘은 이미 돌렸어요" to "내일 0시에 다시 돌릴 수 있어요"
                }
                Text(title, style = Type.title2.bold, textAlign = TextAlign.Center)
                Text(note, style = Type.subheadline.tabular, color = Theme.secondary, textAlign = TextAlign.Center)
            }
        }
    }
}

@Composable
private fun Gain(points: Int) {
    var goal by remember { mutableIntStateOf(0) }
    LaunchedEffect(points) { goal = points }
    val shown by animateIntAsState(goal, tween(900), label = "gain")
    LimitedFontScale { Text("+$shown", Modifier.clearAndSetSemantics { contentDescription = "$points 크레딧" }, style = Type.largeTitle.heavy.tabular.copy(fontSize = 52.sp, lineHeight = 58.sp), color = Theme.vip) }
}

@Composable
internal fun Odds(slots: List<Roulette.Slot>, won: Int?) {
    Column(Modifier.fillMaxWidth().background(Theme.background.copy(alpha = 0.62f), RoundedCornerShape(16.dp)).padding(horizontal = 6.dp, vertical = 10.dp), Arrangement.spacedBy(7.dp), Alignment.CenterHorizontally) {
        LimitedFontScale {
            Row(Modifier.fillMaxWidth()) {
                slots.sortedBy { it.points }.forEach { slot ->
                    val isWon = slot.points == won
                    Column(
                        Modifier.weight(1f).background(if (isWon) Theme.vip else Theme.veil(0f), RoundedCornerShape(10.dp)).padding(vertical = 6.dp).semantics(mergeDescendants = true) {},
                        Arrangement.spacedBy(1.dp),
                        Alignment.CenterHorizontally,
                    ) {
                        Text("${slot.points}", style = Type.footnote.bold.tabular, color = if (isWon) Theme.background else Theme.text)
                        Text("${slot.percent}%", style = Type.caption2.tabular, color = if (isWon) Theme.background else Theme.muted)
                    }
                }
            }
        }
        Text("숫자 아래가 당첨 확률이에요. 칸의 크기와는 달라요.", style = Type.caption, color = Theme.muted, textAlign = TextAlign.Center)
    }
}

@Composable
internal fun Action(turn: Turn, onPlay: () -> Unit, onDone: () -> Unit) {
    when (turn) {
        Turn.Ready -> PrimaryButton("돌리기", onPlay, Modifier.fillMaxWidth())
        Turn.Spinning -> PrimaryButton("돌아가는 중", {}, Modifier.fillMaxWidth(), enabled = false)
        else -> PrimaryButton("확인", onDone, Modifier.fillMaxWidth())
    }
}
