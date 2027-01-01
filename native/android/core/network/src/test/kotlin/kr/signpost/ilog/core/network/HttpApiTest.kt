package kr.signpost.ilog.core.network

import java.util.concurrent.TimeUnit
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.SocketEffect
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class HttpApiTest {
    private val server = MockWebServer()
    private val broken = mutableListOf<String>()
    private var isOnline = true

    @Before
    fun start() = server.start()

    @After
    fun stop() = server.close()

    private fun api() = HttpApi(
        server.url("/").toString(),
        OkHttpClient.Builder().connectTimeout(1, TimeUnit.SECONDS).build(),
        { isOnline },
        { line, isContractBroken -> if (isContractBroken) broken += line },
        retry = RetryPolicy(baseDelay = 1.milliseconds),
    )

    private fun reply(status: Int, body: String = "", vararg headers: Pair<String, String>) = server.enqueue(
        MockResponse.Builder().code(status).body(body).apply { headers.forEach { (name, value) -> addHeader(name, value) } }.build(),
    )

    private fun failure(endpoint: Endpoint<*>): ApiError = runBlocking {
        try {
            api().send(endpoint)
            error("실패해야 한다")
        } catch (error: ApiError) {
            error
        }
    }

    @Test
    fun `경로와 물음이 한글이어도 깨지지 않는다`() {
        reply(200, """{"items":[],"nextCursor":null}""")
        runBlocking { api().send(Endpoints.tag("로맨스/멜로", cursor = "a+b")) }
        val url = server.takeRequest().url
        assertEquals(listOf("api", "tags", "로맨스/멜로", "episodes"), url.pathSegments)
        assertEquals("a+b", url.queryParameter("cursor"))
    }

    @Test
    fun `상태를 바꾸는 요청에만 Origin 을 붙인다`() {
        reply(200, """{"items":[],"nextCursor":null}""")
        reply(204)
        runBlocking {
            api().send(Endpoints.trendingTags())
            api().send(Endpoints.countView("e1"))
        }
        assertNull(server.takeRequest().headers["Origin"])
        assertEquals(server.url("/").toString().trimEnd('/'), server.takeRequest().headers["Origin"])
    }

    @Test
    fun `서버가 말한 오류를 그대로 전한다`() {
        reply(404, """{"error":{"code":"E_SERIES_NOT_FOUND","message":"시리즈를 찾을 수 없습니다.","requestId":"r1"}}""")
        val error = failure(Endpoints.series("x"))
        assertEquals(ErrorCode.SeriesNotFound, error.code)
        assertEquals("시리즈를 찾을 수 없습니다.", error.userMessage)
        assertEquals("r1", (error as ApiError.Server).fault.requestId)
    }

    @Test
    fun `우리 형식이 아닌 오류도 사람이 읽을 말로 바꾼다`() {
        repeat(3) { reply(502, "<html>Bad Gateway</html>") }
        assertEquals("서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.", failure(Endpoints.trendingTags()).userMessage)
        assertEquals(3, server.requestCount)
    }

    @Test
    fun `잠깐의 실패는 다시 보내 넘어간다`() {
        reply(503)
        reply(200, """{"items":[{"name":"sf","useCount":1}],"nextCursor":null}""")
        assertEquals(1, runBlocking { api().send(Endpoints.trendingTags()) }.items.size)
    }

    @Test
    fun `약속과 다른 응답은 기록하고 다시 보내지 않는다`() {
        reply(200, """{"unexpected":true}""")
        assertTrue(failure(Endpoints.trendingTags()) is ApiError.Contract)
        assertEquals(1, server.requestCount)
        assertEquals(1, broken.size)
    }

    @Test
    fun `끊긴 것과 서버 문제를 다르게 말한다`() {
        server.enqueue(MockResponse.Builder().onRequestStart(SocketEffect.CloseSocket()).build())
        isOnline = false
        assertTrue(failure(Endpoints.trendingTags()) is ApiError.Offline)
    }

    @Test
    fun `취소는 실패로 바뀌지 않는다`() = runBlocking {
        server.enqueue(MockResponse.Builder().headersDelay(5, TimeUnit.SECONDS).build())
        val outcome = CompletableDeferred<Throwable>()
        val job = launch(Dispatchers.Default) {
            try {
                api().send(Endpoints.trendingTags())
            } catch (error: Throwable) {
                outcome.complete(error)
                throw error
            }
        }
        server.takeRequest()
        job.cancelAndJoin()
        assertTrue(outcome.await() is CancellationException)
    }
}
