package kr.signpost.ilog.feature.bonus

import java.time.ZoneId
import java.time.ZonedDateTime
import org.junit.Assert.assertEquals
import org.junit.Test

class ReminderTest {
    private fun at(day: Int, hour: Int) = ZonedDateTime.of(2026, 12, day, hour, 0, 0, 0, ZoneId.of("Asia/Seoul"))

    @Test
    fun `아직 안 받았으면 오늘 저녁에 알린다`() = assertEquals(at(30, 20), nextReminder(at(30, 9), claimedToday = false))

    @Test
    fun `받았거나 저녁이 지났으면 내일이다`() {
        assertEquals(at(31, 20), nextReminder(at(30, 9), claimedToday = true))
        assertEquals(at(31, 20), nextReminder(at(30, 21), claimedToday = false))
    }
}
