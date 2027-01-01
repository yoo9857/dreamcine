package kr.signpost.ilog.shared

import android.app.PictureInPictureParams
import android.content.pm.PackageManager
import android.graphics.Rect
import android.os.Build
import android.util.Rational
import androidx.activity.ComponentActivity
import androidx.activity.compose.LocalActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.IntRect
import androidx.core.app.PictureInPictureModeChangedInfo
import androidx.core.util.Consumer
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.player.PlayerEngine

/** 시스템이 받아 주는 가장 길쭉한 비율. 넘으면 앱이 멈추므로 안쪽으로 맞춘다. */
private const val WIDEST = 2.39

/** 재생하다가 앱을 벗어나면 작은 창에서 이어 본다. [frame] 은 영상이 놓인 자리로, 거기서부터 매끄럽게 줄어든다. 지금 작은 창 안에 있는지를 돌려준다. */
@Composable
fun pictureInPicture(engine: PlayerEngine, isAllowed: Boolean, frame: IntRect?): Boolean {
    val activity = LocalActivity.current as? ComponentActivity ?: return false
    val isSupported = remember(activity) { activity.packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE) }
    if (!isSupported) return false
    val state by engine.state.collectAsStateWithLifecycle()
    val canEnter = isAllowed && state.isPlaying
    val ratio = (state.playback?.aspectRatio ?: (16.0 / 9)).coerceIn(1 / WIDEST, WIDEST)
    DisposableEffect(activity, canEnter, ratio, frame) {
        activity.setPictureInPictureParams(params(ratio, frame, canEnter))
        // 안드로이드 11까지는 시스템이 스스로 열어 주지 않는다.
        val leaving = Runnable { if (canEnter && Build.VERSION.SDK_INT < Build.VERSION_CODES.S) activity.enterPictureInPictureMode(params(ratio, frame, true)) }
        activity.addOnUserLeaveHintListener(leaving)
        onDispose {
            activity.removeOnUserLeaveHintListener(leaving)
            activity.setPictureInPictureParams(params(ratio, frame, false))
        }
    }
    var isInside by remember(activity) { mutableStateOf(activity.isInPictureInPictureMode) }
    DisposableEffect(activity) {
        val listener = Consumer<PictureInPictureModeChangedInfo> { isInside = it.isInPictureInPictureMode }
        activity.addOnPictureInPictureModeChangedListener(listener)
        onDispose { activity.removeOnPictureInPictureModeChangedListener(listener) }
    }
    return isInside
}

private fun params(ratio: Double, frame: IntRect?, entersAlone: Boolean): PictureInPictureParams =
    PictureInPictureParams.Builder().setAspectRatio(Rational((ratio * 1000).toInt(), 1000)).apply {
        frame?.let { setSourceRectHint(Rect(it.left, it.top, it.right, it.bottom)) }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) setAutoEnterEnabled(entersAlone).setSeamlessResizeEnabled(true)
    }.build()
