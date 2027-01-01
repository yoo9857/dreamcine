package kr.signpost.ilog.navigation

import androidx.compose.animation.SharedTransitionScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.navigation3.ui.LocalNavAnimatedContentScope

/** 화면을 넘나드는 움직임의 무대. 미리보기나 시트처럼 무대가 없는 곳에서는 `null` 이고, 그때는 움직이지 않는다. */
val LocalZoomStage = staticCompositionLocalOf<SharedTransitionScope?> { null }

/** 누른 그림이 그 자리에서 커지며 다음 화면이 된다. [origin] 이 같은 두 곳이 이어진다. */
@Composable
fun Modifier.zoom(origin: String?, radius: Dp = 0.dp): Modifier {
    val stage = LocalZoomStage.current
    if (stage == null || origin == null) return this
    val visibility = LocalNavAnimatedContentScope.current
    return with(stage) {
        this@zoom.sharedElement(
            rememberSharedContentState(origin),
            visibility,
            clipInOverlayDuringTransition = OverlayClip(RoundedCornerShape(radius)),
        )
    }
}
