package kr.signpost.ilog.designsystem

import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.text.selection.LocalTextSelectionColors
import androidx.compose.foundation.text.selection.TextSelectionColors
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/** 색, 모서리, 여백은 여기서만 정한다. 웹의 `tokens.css`, iPhone 앱의 `Theme.swift` 와 같은 값이다. */
object Theme {
    val background = Color(0xFF0B0B10)
    val elevated = Color(0xFF16161D)
    val overlay = Color(0xFF21212B)
    val text = Color(0xFFF4F4F7)
    val secondary = Color(0xFFBCBCC9)
    val muted = Color(0xFF9C9CAA)
    val line = Color(0xFF2A2A35)
    val danger = Color(0xFFFF7A7A)
    val brand = Color(0xFFE0121B)
    val brandBright = Color(0xFFFF4B4B)
    val vip = Color(0xFFF4CE83)

    val gutter = 20.dp

    /** 넓은 화면에서 글과 설정이 끝없이 늘어나지 않게 하는 폭. */
    val readable = 760.dp

    object Radius {
        val small = 8.dp
        val medium = 14.dp
        val large = 22.dp
    }

    /** 흰색을 얇게 얹은 면. 어떤 배경 위에서도 한 단계 떠 보인다. */
    fun veil(alpha: Float) = Color.White.copy(alpha = alpha)

    fun fade(vararg stops: Pair<Float, Color>) = Brush.verticalGradient(*stops)
}

@Composable
fun IlogTheme(content: @Composable () -> Unit) {
    val colors = darkColorScheme(
        primary = Theme.brand,
        onPrimary = Color.White,
        background = Theme.background,
        onBackground = Theme.text,
        surface = Theme.elevated,
        onSurface = Theme.text,
        onSurfaceVariant = Theme.secondary,
        surfaceContainer = Theme.overlay,
        surfaceContainerLow = Theme.elevated,
        surfaceContainerHigh = Theme.overlay,
        surfaceContainerHighest = Theme.overlay,
        outlineVariant = Theme.line,
        error = Theme.danger,
    )
    MaterialTheme(colorScheme = colors) {
        CompositionLocalProvider(
            // 물결 대신 살짝 눌리는 느낌을 쓴다. 누를 수 있는 것은 모두 `pressable` 을 거친다.
            LocalIndication provides NoIndication,
            LocalContentColor provides Theme.text,
            LocalTextStyle provides Type.body,
            LocalTextSelectionColors provides TextSelectionColors(Theme.brandBright, Theme.brandBright.copy(alpha = 0.35f)),
            content = content,
        )
    }
}
