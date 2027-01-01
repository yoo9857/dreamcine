package kr.signpost.ilog.designsystem

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.IndicationNodeFactory
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.node.DelegatableNode
import androidx.compose.ui.semantics.Role

internal object NoIndication : IndicationNodeFactory {
    override fun create(interactionSource: InteractionSource): DelegatableNode = object : Modifier.Node() {}

    override fun equals(other: Any?) = other === this

    override fun hashCode() = System.identityHashCode(this)
}

/** 누르면 살짝 작아지고 어두워진다. 카드, 버튼, 아이콘이 모두 같은 느낌으로 눌린다. */
fun Modifier.pressable(
    enabled: Boolean = true,
    label: String? = null,
    role: Role? = Role.Button,
    onClick: () -> Unit,
): Modifier = composed {
    val source = remember { MutableInteractionSource() }
    val isPressed by source.collectIsPressedAsState()
    val pressed by animateFloatAsState(if (isPressed) 1f else 0f, tween(PRESS_MS), label = "press")
    graphicsLayer {
        val scale = 1f - 0.03f * pressed
        scaleX = scale
        scaleY = scale
        alpha = 1f - 0.15f * pressed
    }.clickable(source, NoIndication, enabled, label, role, onClick)
}

private const val PRESS_MS = 180
