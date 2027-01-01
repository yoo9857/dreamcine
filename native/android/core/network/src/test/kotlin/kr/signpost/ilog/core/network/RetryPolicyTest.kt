package kr.signpost.ilog.core.network

import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class RetryPolicyTest {
    private val policy = RetryPolicy()

    private fun server(status: Int, retryAfter: Duration? = null) = ApiError.Server(ServerFault(status, "E", "", retryAfter = retryAfter))

    private fun wait(error: ApiError, attempt: Int = 1, method: HttpMethod = HttpMethod.Get) = policy.delayAfter(error, attempt, method, jitter = 1.0)

    @Test
    fun `읽기는 점점 길게 기다리며 다시 보낸다`() {
        assertEquals(400.milliseconds, wait(ApiError.Transport()))
        assertEquals(800.milliseconds, wait(server(503), attempt = 2))
        assertNull(wait(server(503), attempt = 3))
    }

    @Test
    fun `쓰기는 다시 보내지 않는다`() = assertNull(wait(ApiError.Transport(), method = HttpMethod.Post))

    @Test
    fun `나아지지 않을 실패는 다시 보내지 않는다`() {
        assertNull(wait(server(404)))
        assertNull(wait(ApiError.Contract("")))
        assertNull(wait(ApiError.Offline()))
    }

    @Test
    fun `서버가 알려 준 시간을 지킨다`() {
        assertEquals(2.seconds, wait(server(429, 2.seconds)))
        assertNull(wait(server(429, 60.seconds)))
        assertNull(wait(server(429)))
    }
}
