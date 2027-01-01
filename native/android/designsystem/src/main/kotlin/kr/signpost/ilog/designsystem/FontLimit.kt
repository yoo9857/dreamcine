package kr.signpost.ilog.designsystem

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density

/** 이보다 크면 옆에 나란히 두던 것을 아래로 내린다. */
val isLargeText @Composable get() = LocalDensity.current.fontScale > 1.3f

/**
 * 탭 막대, 이레 칸, 배너처럼 자리가 정해진 곳에서 글자를 [max] 배까지만 키운다.
 * 읽는 글에는 쓰지 않는다. 화면 낭독기는 이름을 그대로 읽는다.
 */
@Composable
fun LimitedFontScale(max: Float = 1.3f, content: @Composable () -> Unit) {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, density.fontScale.coerceAtMost(max)), content = content)
}
