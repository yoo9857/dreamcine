package kr.signpost.ilog.core.model

import java.time.DateTimeException
import java.time.LocalDate

/** 여덟 자리로 적은 생년월일. 날짜 고르기는 기본값이 그대로 저장되기 쉬워, 관람 연령에 쓰는 값은 직접 적게 한다. */
object BirthDate {
    const val LENGTH = 8

    /** 서버에 보낼 yyyy-MM-dd. 없는 날짜, 앞으로 올 날짜, 120년보다 오래된 날짜는 받지 않는다. */
    fun plain(digits: String, today: LocalDate = LocalDate.now()): String? {
        if (digits.length != LENGTH || digits.any { it !in '0'..'9' }) return null
        val date = try {
            LocalDate.of(digits.take(4).toInt(), digits.substring(4, 6).toInt(), digits.takeLast(2).toInt())
        } catch (_: DateTimeException) {
            return null
        }
        return date.toString().takeIf { !date.isAfter(today) && !date.isBefore(today.minusYears(120)) }
    }
}
