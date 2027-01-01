package kr.signpost.ilog.core.model

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BirthDateTest {
    private val today = LocalDate.of(2027, 1, 1)

    @Test
    fun `있는 날짜만 받는다`() {
        assertEquals("1995-06-15", BirthDate.plain("19950615", today))
        assertEquals("2024-02-29", BirthDate.plain("20240229", today))
        listOf("20230229", "19951301", "1995061", "1995-6-1", "").forEach { assertNull(it, BirthDate.plain(it, today)) }
    }

    @Test
    fun `앞으로 올 날과 너무 오래된 날은 받지 않는다`() {
        assertEquals("2027-01-01", BirthDate.plain("20270101", today))
        assertNull(BirthDate.plain("20270102", today))
        assertEquals("1907-01-01", BirthDate.plain("19070101", today))
        assertNull(BirthDate.plain("19061231", today))
    }
}
