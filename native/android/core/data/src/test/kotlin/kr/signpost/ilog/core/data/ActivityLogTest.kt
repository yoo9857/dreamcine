package kr.signpost.ilog.core.data

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Test

class ActivityLogTest {
    private val today = LocalDate.of(2027, 1, 2)

    private fun days(vararg ago: Long) = ago.associate { today.minusDays(it).toString() to ActivityDay(watchSeconds = 60.0) }

    @Test
    fun `이레를 빠짐없이 채운다`() {
        val week = ActivityLog.week(days(0, 3, 8), today)
        assertEquals(7, week.size)
        assertEquals(today, week.last().first)
        assertEquals(2, week.count { it.second.watchSeconds > 0 })
    }

    @Test
    fun `오늘 아직 안 봤다고 이어 본 날이 끊기지 않는다`() {
        assertEquals(3, ActivityLog.streak(days(0, 1, 2, 4), today))
        assertEquals(2, ActivityLog.streak(days(1, 2), today))
        assertEquals(0, ActivityLog.streak(days(2, 3), today))
    }
}
