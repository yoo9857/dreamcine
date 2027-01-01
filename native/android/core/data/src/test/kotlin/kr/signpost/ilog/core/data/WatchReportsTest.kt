package kr.signpost.ilog.core.data

import kotlinx.coroutines.test.runTest
import kr.signpost.ilog.core.network.ApiError
import org.junit.Assert.assertEquals
import org.junit.Test

class WatchReportsTest {
    private val sent = mutableListOf<Triple<String, Int, Boolean>>()
    private var failure: ApiError? = null
    private val reports = WatchReports { episode, seconds, isFromHome ->
        failure?.let { throw it }
        sent += Triple(episode, seconds, isFromHome)
    }

    @Test
    fun `서른 초가 모이면 보낸다`() = runTest {
        reports.add("a", 15.4, isFromHome = true, by = "me")
        assertEquals(0, sent.size)
        reports.add("a", 15.4, isFromHome = true, by = "me")
        assertEquals(listOf(Triple("a", 30, true)), sent)
    }

    @Test
    fun `끊긴 동안 본 것은 이어지면 나누어 모두 보낸다`() = runTest {
        failure = ApiError.Offline()
        repeat(7) { reports.add("a", 30.0, isFromHome = false, by = "me") }
        failure = null
        reports.flush()
        assertEquals(listOf(90, 90, 30), sent.map { it.second })
    }

    @Test
    fun `받아 주지 않는 작품이 뒤의 것을 막지 않는다`() = runTest {
        failure = fault("E_EPISODE_NOT_FOUND", 404)
        reports.add("gone", 40.0, isFromHome = false, by = "me")
        failure = null
        reports.add("b", 31.0, isFromHome = false, by = "me")
        assertEquals(listOf(Triple("b", 31, false)), sent)
    }

    @Test
    fun `앞사람이 본 시간을 뒷사람에게 넘기지 않는다`() = runTest {
        reports.add("a", 29.0, isFromHome = false, by = "first")
        reports.add("a", 29.0, isFromHome = false, by = "second")
        assertEquals(0, sent.size)
    }
}
