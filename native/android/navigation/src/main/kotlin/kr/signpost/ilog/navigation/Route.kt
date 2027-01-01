package kr.signpost.ilog.navigation

import androidx.compose.runtime.Immutable
import androidx.navigation3.runtime.NavKey
import java.net.URI
import kotlinx.serialization.Serializable
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.PublicUser

/** 갈 수 있는 화면의 전부. 화면끼리는 이것으로만 이어진다. 그대로 저장되므로 앱이 꺼졌다 켜져도 보던 자리로 돌아온다. */
@Immutable
@Serializable
sealed interface Route : NavKey {
    // 탭의 첫 화면
    @Serializable
    data object Recommend : Route

    @Serializable
    data object QuickWatch : Route

    @Serializable
    data object Home : Route

    @Serializable
    data object Bonus : Route

    @Serializable
    data object Profile : Route

    // 탭 위에 열리는 화면
    @Serializable
    data class Watch(val ref: EpisodeRef) : Route

    @Serializable
    data class Series(val id: String, val creator: PublicUser? = null) : Route

    @Serializable
    data class Creator(val user: PublicUser) : Route

    @Serializable
    data class Tag(val name: String) : Route

    @Serializable
    data object Search : Route

    @Serializable
    data object ViewingSettings : Route

    @Serializable
    data object Library : Route

    @Serializable
    data object CreditHistory : Route

    @Serializable
    data object CreatorTier : Route

    @Serializable
    data object Roulette : Route

    @Serializable
    data object Notifications : Route

    @Serializable
    data object Account : Route

    @Serializable
    data object DeleteAccount : Route

    companion object {
        private val SITE_HOSTS = setOf("dreamfixo.com", "www.dreamfixo.com")

        /** `ilog://watch/<id>`, `https://dreamfixo.com/series/<id>` 를 화면으로 바꾼다. 모르는 주소는 `null` 이다. */
        fun parse(link: String): Route? {
            // 밖에서 온 글자라 무엇이든 들어 있을 수 있다. 주소가 아니면 조용히 무시한다.
            val uri = runCatching { URI(link) }.getOrNull() ?: return null
            val path = uri.path.orEmpty().split('/').filter { it.isNotEmpty() }
            val parts = when (uri.scheme) {
                "ilog" -> listOfNotNull(uri.host) + path
                "https" -> if (uri.host in SITE_HOSTS) path else return null
                else -> return null
            }
            if (parts == listOf("bonus")) return Bonus
            val id = parts.getOrNull(1)?.takeIf { parts.size == 2 && it.isNotBlank() } ?: return null
            return when (parts[0]) {
                "watch" -> Watch(EpisodeRef(id))
                "series" -> Series(id)
                "tags" -> Tag(id)
                else -> null
            }
        }
    }
}

/** 아래쪽 탭. 홈이 가운데에 있다. */
enum class AppTab(val root: Route) {
    Recommend(Route.Recommend),
    QuickWatch(Route.QuickWatch),
    Home(Route.Home),
    Bonus(Route.Bonus),
    Profile(Route.Profile),
}
