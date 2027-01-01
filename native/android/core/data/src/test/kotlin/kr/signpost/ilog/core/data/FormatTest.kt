package kr.signpost.ilog.core.data

import kotlin.time.Duration.Companion.days
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.seconds
import org.junit.Assert.assertEquals
import org.junit.Test

class FormatTest {
    @Test
    fun `길이`() {
        assertEquals(listOf("0:00", "1:05", "1:01:40"), listOf(-3, 65, 3700).map(Format::duration))
    }

    @Test
    fun `큰 수는 올리지 않고 버린다`() {
        assertEquals(listOf("0", "9,999", "1만", "1.2만", "9999만", "1억", "3.4억"), listOf(0L, 9_999, 10_000, 12_999, 99_999_999, 100_000_000, 349_999_999).map { Format.count(it) })
    }

    @Test
    fun `지난 시간`() {
        val gaps = listOf(5.seconds, 3.hours, 2.days, 15.days, 60.days, 800.days)
        assertEquals(listOf("방금", "3시간 전", "2일 전", "2주 전", "2개월 전", "2년 전"), gaps.map { Format.relative(now - it, now) })
    }
}
