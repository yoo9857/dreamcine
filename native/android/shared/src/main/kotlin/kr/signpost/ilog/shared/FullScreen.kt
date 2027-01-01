package kr.signpost.ilog.shared

import android.content.pm.ActivityInfo
import android.view.WindowManager
import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.designsystem.Type

/** 보던 재생기를 그대로 화면 가득 연다. 가로 작품은 기기를 돌리지 않아도 가로로 열리고, 닫으면 원래 방향으로 돌아온다. */
@Composable
fun FullScreenVideo(engine: PlayerEngine, onClose: () -> Unit) {
    val state by engine.state.collectAsStateWithLifecycle()
    val isWide = (state.playback?.aspectRatio ?: 1.0) > 1
    val activity = LocalActivity.current
    DisposableEffect(activity, isWide) {
        val before = activity?.requestedOrientation ?: ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        if (isWide) activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        onDispose { activity?.requestedOrientation = before }
    }
    Dialog(onClose, DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        val window = (LocalView.current.parent as? DialogWindowProvider)?.window
        DisposableEffect(window) {
            window?.run {
                setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
                WindowCompat.getInsetsController(this, decorView).run {
                    systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                    hide(WindowInsetsCompat.Type.systemBars())
                }
            }
            onDispose {}
        }
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            VideoSurface(engine, Modifier.fillMaxSize(), moves = false)
            Captions(engine, Modifier.align(Alignment.BottomCenter).padding(bottom = 28.dp), Type.title3)
            PlayerControls(engine, isFull = true, onClose)
            PlayerGate(engine, opensFreely = true, onBack = onClose)
        }
    }
}
