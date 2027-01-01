package kr.signpost.ilog.core.player

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class WatchMeterTest {
    private val meter = WatchMeter()

    /** [from] 초부터 [seconds] 초 동안 0.25초마다 신호를 준다. */
    private fun watch(from: Int, seconds: Int, isPlaying: Boolean = true) =
        (0..seconds * 4).flatMap { meter.tick(from + it / 4.0, isPlaying) }

    @Test
    fun `30초를 실제로 봐야 조회수 한 번이다`() {
        assertEquals(0, watch(0, 29).count { it == WatchMeter.Event.CountView })
        assertEquals(1, watch(29, 60).count { it == WatchMeter.Event.CountView })
    }

    @Test
    fun `건너뛴 구간은 본 시간이 아니다`() {
        val events = (0..100).flatMap { meter.tick(it * 10.0, isPlaying = true) }
        assertEquals(emptyList<WatchMeter.Event>(), events)
    }

    @Test
    fun `멈춘 동안에는 아무것도 보내지 않는다`() = assertEquals(emptyList<WatchMeter.Event>(), watch(0, 60, isPlaying = false))

    @Test
    fun `15초마다 위치를 남긴다`() = assertEquals(listOf(15, 30, 45), watch(0, 50).filterIsInstance<WatchMeter.Event.Save>().map { it.seconds })

    @Test
    fun `같은 자리는 두 번 남기지 않는다`() {
        assertEquals(WatchMeter.Event.Save(7), meter.flush(7.9))
        assertNull(meter.flush(7.2))
        assertNull(meter.flush(0.4))
    }
}
