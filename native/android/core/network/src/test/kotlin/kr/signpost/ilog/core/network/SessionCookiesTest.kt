package kr.signpost.ilog.core.network

import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class SessionCookiesTest {
    private val server = MockWebServer()
    private lateinit var cookies: SessionCookies
    private lateinit var api: HttpApi

    @Before
    fun start() {
        server.start()
        cookies = SessionCookies(server.url("/").toString())
        api = HttpApi(server.url("/").toString(), OkHttpClient(), { true }, { _, _ -> }, cookies, RetryPolicy(maxAttempts = 1))
    }

    @After
    fun stop() = server.close()

    private fun reply(status: Int, body: String = "", vararg cookie: String) =
        server.enqueue(MockResponse.Builder().code(status).body(body).apply { cookie.forEach { addHeader("Set-Cookie", it) } }.build())

    private fun unauthorized(code: String) = reply(401, """{"error":{"code":"$code","message":"","fields":null,"requestId":"r"}}""")

    private fun expires(endpoint: Endpoint<*>): Boolean = runBlocking {
        val told = async(start = CoroutineStart.UNDISPATCHED) { withTimeoutOrNull(300.milliseconds) { api.sessionExpirations.first() } }
        assertTrue(runCatching { api.send(endpoint) }.isFailure)
        told.await() != null
    }

    @Test
    fun `로그인하면 받은 표를 다음 요청부터 보낸다`() {
        reply(204, "", "authjs.session-token=abc; Path=/; HttpOnly; Max-Age=600")
        reply(204)
        runBlocking { repeat(2) { api.send(Endpoints.countView("e1")) } }
        assertNull(server.takeRequest().headers["Cookie"])
        assertEquals("authjs.session-token=abc", server.takeRequest().headers["Cookie"])
        assertEquals("abc", cookies.token)
    }

    @Test
    fun `저장해 둔 로그인을 되살리고, 지우면 보내지 않는다`() {
        cookies.install("kept")
        reply(204)
        reply(204)
        runBlocking { api.send(Endpoints.countView("e1")) }
        cookies.clear()
        runBlocking { api.send(Endpoints.countView("e1")) }
        assertEquals("authjs.session-token=kept", server.takeRequest().headers["Cookie"])
        assertNull(server.takeRequest().headers["Cookie"])
        assertNull(cookies.token)
    }

    @Test
    fun `서버가 표를 거두면 로그아웃된다`() {
        cookies.install("old")
        reply(204, "", "authjs.session-token=; Path=/; Max-Age=0")
        runBlocking { api.send(Endpoints.countView("e1")) }
        assertNull(cookies.token)
    }

    @Test
    fun `HTTPS 에서는 안전한 이름으로만 찾는다`() {
        val live = SessionCookies("https://dreamfixo.com")
        live.install("abc")
        assertEquals("abc", live.token)
        assertTrue(live.isCurrent("__Secure-authjs.session-token=abc"))
    }

    @Test
    fun `로그인한 채로 401 을 받았을 때만 만료다`() {
        unauthorized("E_AUTH_REQUIRED")
        assertFalse(expires(AccountEndpoints.me))
        cookies.install("old")
        unauthorized("E_AUTH_REQUIRED")
        assertTrue(expires(AccountEndpoints.me))
        // 계정을 지우다 비밀번호를 틀린 것으로 로그아웃시키지 않는다.
        unauthorized("E_AUTH_INVALID_CREDENTIALS")
        assertFalse(expires(AccountEndpoints.deleteAccount("haneul", "wrong", null)))
    }
}
