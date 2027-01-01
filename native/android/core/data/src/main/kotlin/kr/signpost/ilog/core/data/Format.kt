package kr.signpost.ilog.core.data

import java.util.Locale
import kotlin.time.Clock
import kotlin.time.Instant

object Format {
    /** 65 → "1:05", 3700 → "1:01:40" */
    fun duration(seconds: Int): String {
        val value = maxOf(0, seconds)
        val (h, m, s) = Triple(value / 3600, value % 3600 / 60, value % 60)
        return if (h > 0) String.format(Locale.KOREA, "%d:%02d:%02d", h, m, s) else String.format(Locale.KOREA, "%d:%02d", m, s)
    }

    /** 한국어 단위로 줄인다. 12_345 → "1.2만" */
    fun count(value: Long): String = when {
        value < 10_000 -> String.format(Locale.KOREA, "%,d", value)
        value < 100_000_000 -> compact(value, 10_000, "만")
        else -> compact(value, 100_000_000, "억")
    }

    fun count(value: Int) = count(value.toLong())

    /** 올림 때문에 "1만" 이 "10000" 처럼 보이지 않도록 소수 첫째 자리에서 버린다. */
    private fun compact(value: Long, unit: Long, suffix: String): String {
        val tenths = value / (unit / 10)
        val (whole, rest) = tenths / 10 to tenths % 10
        return if (rest == 0L || whole >= 100) "$whole$suffix" else "$whole.$rest$suffix"
    }

    fun relative(date: Instant, now: Instant = Clock.System.now()): String {
        val gap = now - date
        val days = gap.inWholeDays
        return when {
            gap.inWholeMinutes < 1 -> "방금"
            gap.inWholeHours < 1 -> "${gap.inWholeMinutes}분 전"
            days < 1 -> "${gap.inWholeHours}시간 전"
            days < 7 -> "${days}일 전"
            days < 30 -> "${days / 7}주 전"
            days < 365 -> "${days / 30}개월 전"
            else -> "${days / 365}년 전"
        }
    }
}
