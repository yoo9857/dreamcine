package kr.signpost.ilog

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.Router
import kr.signpost.ilog.shared.Stores

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    @Inject lateinit var stores: Stores

    /** 알림이나 링크가 가리키는 곳. 화면이 준비되면 연다. */
    private var pending by mutableStateOf<Route?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        // 설정을 읽기 전에는 무엇을 보여도 되는지 모른다. 그동안은 시작 화면이 떠 있다.
        installSplashScreen().setKeepOnScreenCondition { stores.settings.state.value == null || !stores.session.isReady.value }
        enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) pending = intent.route()
        setContent {
            val router = rememberSaveable(saver = Router.Saver) { Router() }
            LaunchedEffect(pending) {
                pending?.let(router::open)
                pending = null
            }
            RootScreen(router, stores)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        pending = intent.route()
    }

    private fun Intent.route(): Route? = dataString?.takeIf { action == Intent.ACTION_VIEW }?.let(Route::parse)
}
