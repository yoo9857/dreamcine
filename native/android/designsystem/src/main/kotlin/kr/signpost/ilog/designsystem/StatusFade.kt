package kr.signpost.ilog.designsystem

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.statusBars
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.platform.LocalDensity

/** 제목까지 함께 밀려 올라가는 화면에서, 지나가는 글자가 시계와 배터리에 겹치지 않게 위를 덮는다. `verticalScroll` 앞에 둔다. [cover] 는 덮는 정도로, 맨 위에 그림이 깔리는 화면은 내린 만큼만 덮는다. */
@Composable
fun Modifier.statusFade(cover: () -> Float = { 1f }): Modifier {
    val top = WindowInsets.statusBars.getTop(LocalDensity.current).toFloat()
    return drawWithContent {
        drawContent()
        drawRect(Theme.background.copy(alpha = 0.94f * cover()), size = Size(size.width, top))
    }
}
