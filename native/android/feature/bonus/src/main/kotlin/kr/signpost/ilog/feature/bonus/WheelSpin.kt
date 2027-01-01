package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Stable
import kotlin.math.pow

/** 다 돌았을 때의 빠르기(초당 각도). 멈추기 시작할 때도 이 빠르기라, 이어지는 자리가 보이지 않는다. */
private const val SPEED = 900f
private const val RUN_UP_MS = 460
private const val SLOWING = 3f

/** 룰렛 바퀴의 움직임. 되감기, 달리기, 멈추기가 한 번의 손짓처럼 이어진다. */
@Stable
internal class WheelSpin(private val count: Int) {
    private val step = 360f / maxOf(1, count)

    /** 첫 칸의 가운데에서 시작한다. 칸 사이에 서 있으면 바늘이 핀에 걸려 휘어 보인다. */
    private val turn = Animatable(-step / 2)

    val angle get() = turn.value

    /** 바늘을 지난 핀의 수. 늘거나 줄 때마다 딸깍 소리가 난다. */
    val pins get() = Math.floorDiv(turn.value.toInt(), step.toInt())

    /** 핀에 걸려 휘었다가 놓이며 돌아오는 바늘의 기울기. */
    val flap get() = flapAt(turn.value / step)

    suspend fun drag(by: Float) = turn.snapTo(turn.value + by)

    /** 살짝 되감았다가 힘껏 돌기 시작한다. */
    suspend fun runUp() {
        turn.animateTo(turn.value - 18f, tween(240, easing = FastOutSlowInEasing))
        turn.animateTo(turn.value + SPEED * RUN_UP_MS / 2_000, tween(RUN_UP_MS, easing = { it * it }))
    }

    /** 결과가 올 때까지 같은 빠르기로 돈다. */
    suspend fun cruise() {
        turn.animateTo(turn.value + SPEED * 60, tween(60_000, easing = LinearEasing))
    }

    /** [index] 칸에 멈춘다. [lean] 은 칸 가운데에서 비켜 서는 정도로, 늘 한가운데에 서면 짜 맞춘 것처럼 보인다. */
    suspend fun land(index: Int, lean: Float) {
        val from = turn.value
        val to = landing(index, count, from, turns = 3) + lean * step
        turn.animateTo(to, tween((SLOWING * (to - from) / SPEED * 1_000).toInt(), easing = { 1 - (1 - it).pow(SLOWING) }))
    }

    /** 결과를 받지 못하면 힘없이 멈춘다. */
    suspend fun giveUp() {
        turn.animateTo(turn.value + 240f, tween(800, easing = LinearOutSlowInEasing))
    }
}

/** 고른 칸의 가운데가 바늘 아래에 오는 각도. 지금보다 늘 앞으로만 돈다. */
internal fun landing(index: Int, count: Int, from: Float, turns: Int): Float {
    val target = 360 - (index + 0.5f) * (360f / maxOf(1, count))
    return from + (target - from % 360 + 360) % 360 + turns * 360
}

/** 핀이 다가오면 바늘이 밀리고, 지나치면 튕겨 돌아온다. [pins] 는 지나온 핀의 수와 다음 핀까지의 몫이다. */
internal fun flapAt(pins: Float): Float {
    val near = (pins + 0.07f).mod(1f)
    return when {
        near < 0.17f -> near / 0.17f * 24
        near < 0.26f -> (0.26f - near) / 0.09f * 24
        else -> 0f
    }
}
