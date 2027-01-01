package kr.signpost.ilog.core.network

import java.util.concurrent.ConcurrentHashMap
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl

/**
 * 우리 서버의 쿠키만 담고, 우리 서버에만 보낸다. 웹과 같은 세션 쿠키로 로그인한다. (07_AUTH_SECURITY §1)
 * 로그인 표만 [token] 으로 꺼내 기기에 남기고, 연령 확인 같은 나머지는 앱을 끄면 사라진다.
 */
class SessionCookies(origin: String) {
    private val origin: HttpUrl = origin.toHttpUrl()

    /** 서버가 쓰는 두 이름. HTTPS 에서는 앞의 것이다. (apps/web/src/auth/types.ts) */
    private val sessionName = if (this.origin.isHttps) "__Secure-authjs.session-token" else "authjs.session-token"
    private val cookies = ConcurrentHashMap<String, Cookie>()

    val token: String? get() = cookies.values.firstOrNull { it.name == sessionName && it.isAlive() }?.value

    /** 기기에 남겨 둔 로그인을 되살린다. */
    fun install(token: String) {
        val cookie = Cookie.Builder().name(sessionName).value(token).hostOnlyDomain(origin.host).path("/").httpOnly().expiresAt(Long.MAX_VALUE)
        keep((if (origin.isHttps) cookie.secure() else cookie).build())
    }

    fun clear() = cookies.clear()

    /** 이 요청이 지금의 로그인으로 보낸 것인가. 로그아웃하기 전에 떠난 요청의 실패로 새 로그인을 끊지 않는다. */
    internal fun isCurrent(header: String?): Boolean = token?.let { header.orEmpty().contains("$sessionName=$it") } ?: false

    /** 통신 층만 쓴다. 위층은 [token] 만 안다. */
    internal val jar = object : CookieJar {
        override fun loadForRequest(url: HttpUrl): List<Cookie> = if (isOurs(url)) cookies.values.filter { it.isAlive() && it.matches(url) } else emptyList()

        override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
            if (isOurs(url)) cookies.forEach { if (it.isAlive()) keep(it) else forget(it) }
        }
    }

    private fun isOurs(url: HttpUrl) = url.host == origin.host && url.port == origin.port && url.scheme == origin.scheme

    private fun keep(cookie: Cookie) {
        cookies[key(cookie)] = cookie
    }

    private fun forget(cookie: Cookie) {
        cookies.remove(key(cookie))
    }

    private fun key(cookie: Cookie) = "${cookie.name} ${cookie.path}"

    private fun Cookie.isAlive() = expiresAt > System.currentTimeMillis()
}
