package kr.signpost.ilog.core.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import androidx.core.content.getSystemService
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kr.signpost.ilog.core.network.OnlineCheck

data class Link(
    val isOnline: Boolean = true,
    /** 쓴 만큼 돈이 드는 회선(모바일 데이터, 종량제 와이파이). */
    val isMetered: Boolean = false,
    /** 사용자가 안드로이드에서 데이터 절약 모드를 켰다. */
    val isConstrained: Boolean = false,
)

/** 연결이 돌아오면 실패했던 화면이 스스로 다시 시도하게 해 준다. */
@Singleton
class Connectivity @Inject constructor(@ApplicationContext context: Context, private val settings: SettingsStore) : OnlineCheck {
    private val manager = context.getSystemService<ConnectivityManager>()
    private val mutable = MutableStateFlow(Link())
    val link: StateFlow<Link> = mutable.asStateFlow()

    /** 누르지 않은 영상까지 미리 받아도 되는가. */
    val allowsPreloading: Boolean
        get() = link.value.run { isOnline && !isConstrained && !(isMetered && settings.now.savesData) }

    init {
        manager?.activeNetwork.let { network -> mutable.value = describe(network?.let { manager?.getNetworkCapabilities(it) }) }
        runCatching {
            manager?.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
                override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
                    mutable.value = describe(capabilities)
                }

                override fun onLost(network: Network) {
                    mutable.value = Link(isOnline = false)
                }
            })
        }.onFailure { Trace.fault("network", "연결 상태를 듣지 못함", it) }
    }

    override fun isOnline() = link.value.isOnline

    private fun describe(capabilities: NetworkCapabilities?): Link {
        // 상태를 알 수 없으면 이어진 것으로 본다. 요청을 해 보면 안다.
        if (capabilities == null) return Link(isOnline = manager?.activeNetwork != null)
        return Link(
            isOnline = capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET),
            isMetered = !capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED),
            isConstrained = manager?.restrictBackgroundStatus == ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED,
        )
    }
}
