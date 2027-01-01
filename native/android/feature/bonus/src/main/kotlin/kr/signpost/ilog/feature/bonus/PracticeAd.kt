package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.delay
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.tabular

private const val SECONDS = 5

/** 광고사를 붙이기 전까지의 연습용 광고 자리. 출시용 앱에는 광고 줄이 없어 열리지 않는다. 끝까지 봐야 참을 돌려준다. */
@Composable
internal fun PracticeAd(onClose: (isFinished: Boolean) -> Unit) {
    var left by remember { mutableIntStateOf(SECONDS) }
    LaunchedEffect(Unit) {
        while (left > 0) {
            delay(1.seconds)
            left -= 1
        }
    }
    Dialog({ onClose(left == 0) }, DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color.Black).padding(12.dp)) {
            GlyphButton(Glyph.Close, "광고 닫기", { onClose(left == 0) }, Modifier.align(Alignment.TopEnd), tint = Color.White)
            Column(Modifier.align(Alignment.Center), Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) {
                Text("연습용 광고", style = Type.title3)
                Text(if (left > 0) "${left}초 뒤에 크레딧을 받을 수 있어요" else "닫으면 크레딧을 받아요", style = Type.footnote.tabular, color = Theme.secondary, textAlign = TextAlign.Center)
            }
        }
    }
}
