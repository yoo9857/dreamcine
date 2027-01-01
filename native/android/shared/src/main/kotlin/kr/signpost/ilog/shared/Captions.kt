package kr.signpost.ilog.shared

import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.media3.common.Player
import androidx.media3.common.text.CueGroup
import androidx.media3.common.util.UnstableApi
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.designsystem.Type

/** 지금 나올 자막. 화면 낭독기가 영상 소리 위로 자막을 읽지 않도록 접근성에서는 뺀다. (웹, iPhone 과 같은 규칙) */
@OptIn(UnstableApi::class)
@Composable
fun Captions(engine: PlayerEngine, modifier: Modifier = Modifier, style: TextStyle = Type.headline) {
    var text by remember(engine) { mutableStateOf(engine.player.currentCues.text) }
    DisposableEffect(engine) {
        val listener = object : Player.Listener {
            override fun onCues(cueGroup: CueGroup) {
                text = cueGroup.text
            }
        }
        engine.player.addListener(listener)
        onDispose { engine.player.removeListener(listener) }
    }
    text?.let {
        Text(
            it,
            modifier.fillMaxWidth(0.9f).wrapContentWidth().background(Color.Black.copy(alpha = 0.65f), RoundedCornerShape(4.dp)).padding(horizontal = 6.dp, vertical = 2.dp).clearAndSetSemantics {},
            style = style,
            color = Color.White,
            textAlign = TextAlign.Center,
        )
    }
}

@get:OptIn(UnstableApi::class)
private val CueGroup.text: String?
    get() = cues.mapNotNull { it.text?.toString()?.trim() }.filter { it.isNotEmpty() }.joinToString("\n").ifEmpty { null }
