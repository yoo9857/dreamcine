package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import kotlin.math.PI
import kotlin.math.cos
import kr.signpost.ilog.core.model.Roulette
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.heavy
import kr.signpost.ilog.designsystem.tabular

/** 테 안쪽에서 도는 판의 크기. 테 그림의 안쪽 가장자리보다 조금 커서 틈이 보이지 않는다. */
private const val FACE = 0.775f

/** 전구가 한 번 바뀌는 데 걸리는 시간. */
internal enum class Lights(val beatMs: Int) { Calm(2_200), Racing(420), Winning(300) }

/** 룰렛 한 대. 판만 돌고 테와 빛은 제자리에 있어, 진짜 물건처럼 빛이 판 위를 스친다. */
@Composable
internal fun Wheel(slots: List<Roulette.Slot>, spin: WheelSpin, lights: Lights, winner: Int?, modifier: Modifier = Modifier) {
    val shade by animateFloatAsState(if (winner != null) 0.62f else 0f, tween(420), label = "shade")
    Box(modifier.aspectRatio(1f).clearAndSetSemantics {}) {
        Face(slots, Modifier.fillMaxSize().graphicsLayer { rotationZ = spin.angle })
        if (winner != null) {
            Canvas(Modifier.fillMaxSize().graphicsLayer { rotationZ = spin.angle }) {
                val step = 360f / slots.size
                slots.indices.filter { it != winner }.forEach { wedge(Brush.radialGradient(listOf(Color.Black, Color.Black)), it * step, step, shade) }
            }
        }
        Spacer(Modifier.fillMaxSize().drawWithCache {
            val radius = size.minDimension / 2 * FACE
            val rim = Brush.radialGradient(0.72f to Color.Transparent, 1f to Color.Black.copy(alpha = 0.5f), radius = radius)
            val sheen = Brush.linearGradient(listOf(Color.White.copy(alpha = 0.16f), Color.Transparent), Offset(size.width * 0.2f, size.height * 0.15f), Offset(size.width * 0.55f, size.height * 0.6f))
            onDrawBehind {
                drawCircle(rim, radius)
                drawCircle(sheen, radius)
            }
        })
        Image(painterResource(DesignR.drawable.art_bezel), null, Modifier.fillMaxSize())
        key(lights) { Bulbs(lights) }
        Image(painterResource(DesignR.drawable.art_hub), null, Modifier.align(Alignment.Center).fillMaxSize(0.25f))
        Image(
            painterResource(DesignR.drawable.art_pointer),
            null,
            Modifier.align(Alignment.TopCenter).fillMaxWidth(0.108f).graphicsLayer {
                transformOrigin = TransformOrigin(0.5f, 0.17f)
                rotationZ = -spin.flap
            },
        )
    }
}

@Composable
private fun Face(slots: List<Roulette.Slot>, modifier: Modifier) {
    val measurer = rememberTextMeasurer()
    Spacer(
        modifier.drawWithCache {
            val radius = size.minDimension / 2 * FACE
            val step = 360f / maxOf(1, slots.size)
            val best = slots.maxOfOrNull { it.points }
            val brushes = slots.mapIndexed { index, slot -> enamel(if (slot.points == best) Theme.vip else if (index % 2 == 0) Theme.brand else night, radius) }
            val labels = slots.map { measurer.measure("${it.points}", Type.title3.heavy.tabular.copy(fontSize = (radius * 0.21f).toSp(), lineHeight = (radius * 0.25f).toSp())) }
            onDrawBehind {
                slots.forEachIndexed { index, slot ->
                    wedge(brushes[index], index * step, step)
                    val label = labels[index]
                    rotate((index + 0.5f) * step) {
                        drawText(label, if (slot.points == best) Theme.background else Color.White, Offset(center.x - label.size.width / 2, center.y - radius * 0.66f - label.size.height / 2))
                    }
                }
                slots.indices.forEach { rotate(it * step) { pin(radius) } }
            }
        },
    )
}

private val night = Theme.brand.copy(alpha = 0.14f).compositeOver(Theme.background)

/** 가운데가 밝고 가장자리로 갈수록 깊어지는 칠. 납작한 색종이처럼 보이지 않게 한다. */
private fun enamel(color: Color, radius: Float) =
    Brush.radialGradient(0f to Color.White.copy(alpha = 0.14f).compositeOver(color), 0.62f to color, 1f to Color.Black.copy(alpha = 0.34f).compositeOver(color), radius = radius)

private fun DrawScope.wedge(brush: Brush, from: Float, sweep: Float, alpha: Float = 1f) {
    val radius = size.minDimension / 2 * FACE
    drawArc(brush, from - 90, sweep, useCenter = true, Offset(center.x - radius, center.y - radius), Size(radius * 2, radius * 2), alpha)
}

/** 칸 사이의 금줄과, 바늘을 튕기는 금속 핀. */
private fun DrawScope.pin(radius: Float) {
    drawLine(Theme.vip.copy(alpha = 0.75f), center, Offset(center.x, center.y - radius), radius * 0.012f)
    val at = Offset(center.x, center.y - radius * 0.915f)
    drawCircle(Color.Black.copy(alpha = 0.45f), radius * 0.036f, at + Offset(0f, radius * 0.008f))
    drawCircle(Brush.radialGradient(listOf(Color.White, Theme.vip, Theme.vip.copy(alpha = 0.7f).compositeOver(Color.Black)), at - Offset(radius * 0.01f, radius * 0.01f), radius * 0.036f), radius * 0.03f, at)
}

/** 하나 걸러 번갈아 밝아지는 전구. 그리기 단계에서만 바뀐다. */
@Composable
private fun Bulbs(lights: Lights) {
    val beat by rememberInfiniteTransition(label = "bulbs").animateFloat(0f, 1f, infiniteRepeatable(tween(lights.beatMs, easing = LinearEasing)), label = "beat")
    Image(painterResource(DesignR.drawable.art_bulbs_a), null, Modifier.fillMaxSize().graphicsLayer { alpha = glow(beat, lights) })
    Image(painterResource(DesignR.drawable.art_bulbs_b), null, Modifier.fillMaxSize().graphicsLayer { alpha = glow(beat + 0.5f, lights) })
}

private fun glow(beat: Float, lights: Lights): Float {
    val wave = (cos(2 * PI * beat).toFloat() + 1) / 2
    // 쉴 때는 은은하게 오가고, 돌 때와 당첨됐을 때는 또렷하게 깜빡인다.
    return if (lights == Lights.Calm) 0.35f + wave * 0.65f else ((wave - 0.5f) * 4 + 0.5f).coerceIn(0f, 1f)
}
