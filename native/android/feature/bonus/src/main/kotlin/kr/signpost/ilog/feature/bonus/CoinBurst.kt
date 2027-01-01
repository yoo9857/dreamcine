package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random
import kr.signpost.ilog.designsystem.R as DesignR

private const val SECONDS = 2.4f
private const val GRAVITY = 1_500f

/** 한 닢의 처음 속도(dp/초)와 도는 빠르기. */
private class Coin(random: Random) {
    private val aim = (-90 + random.nextDouble(-48.0, 48.0)) * PI / 180
    private val push = random.nextDouble(620.0, 1_050.0)
    val across = (cos(aim) * push).toFloat()
    val up = (sin(aim) * push).toFloat()
    val delay = random.nextFloat() * 0.28f
    val size = 22 + random.nextFloat() * 22
    val flip = 5 + random.nextFloat() * 8
    val tilt = random.nextFloat() * 240 - 120
}

/** 당첨되면 바퀴 가운데에서 동전이 솟았다가 떨어진다. [from] 은 솟는 자리로, 화면 높이에 대한 몫이다. */
@Composable
internal fun CoinBurst(count: Int, from: Float, modifier: Modifier = Modifier) {
    val picture = ImageBitmap.imageResource(DesignR.drawable.art_hub)
    val coins = remember(count) { Random(count).let { random -> List(count) { Coin(random) } } }
    val clock = remember { Animatable(0f) }
    // 움직임을 끈 휴대폰에서는 시계가 곧바로 끝으로 가서 아무것도 그리지 않는다.
    LaunchedEffect(Unit) { clock.animateTo(SECONDS, tween((SECONDS * 1_000).toInt(), easing = LinearEasing)) }
    Canvas(modifier.fillMaxSize()) {
        val now = clock.value
        if (now >= SECONDS) return@Canvas
        coins.forEach { coin ->
            val age = now - coin.delay
            if (age <= 0) return@forEach
            val x = size.width / 2 + (coin.across * age).dp.toPx()
            val y = size.height * from + (coin.up * age + GRAVITY * age * age / 2).dp.toPx()
            val side = coin.size.dp.roundToPx()
            withTransform({
                translate(x, y)
                rotate(coin.tilt * age, Offset.Zero)
                scale(abs(cos(coin.flip * age)).coerceAtLeast(0.1f), 1f, Offset.Zero)
            }) { drawImage(picture, dstOffset = IntOffset(-side / 2, -side / 2), dstSize = IntSize(side, side)) }
        }
    }
}
