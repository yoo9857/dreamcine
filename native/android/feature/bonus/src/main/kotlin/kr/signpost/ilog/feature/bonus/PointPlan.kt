package kr.signpost.ilog.feature.bonus

import kotlin.math.ceil
import kotlin.math.min
import kr.signpost.ilog.feature.bonus.TierPolicy.Activity

/** 계획에서 고르는 값 하나. [steps] 는 단추를 누를 때 차례로 바뀌는 수이고, [days] 일 동안의 양이다. */
internal enum class Habit(val activity: Activity, val steps: List<Int>, val start: Int, val days: Int, val perUnit: Int = 1) {
    Watch(Activity.WatchHours, listOf(0, 10, 20, 30, 45, 60, 90, 120, 180), 3, 1, perUnit = 60),
    Comment(Activity.Comments, listOf(0, 1, 2, 3, 5, 10, 20), 1, 1),
    Like(Activity.Likes, listOf(0, 1, 3, 5, 10, 20, 30), 2, 1),
    Publish(Activity.Episodes, listOf(0, 1, 2, 4, 8, 12, 20, 30), 0, 30),
    Follow(Activity.Followers, listOf(0, 10, 50, 100, 500, 1_000, 5_000), 0, 30),
    View(Activity.Views, listOf(0, 1_000, 5_000, 10_000, 50_000, 100_000, 1_000_000), 0, 30, perUnit = 100),
    ;

    val isCreating get() = days > 1

    fun text(step: Int): String {
        val value = steps[step]
        val period = if (days == 1) "하루" else "한 달"
        val amount = when (this) {
            Watch -> if (value >= 60) listOfNotNull("${value / 60}시간", (value % 60).takeIf { it > 0 }?.let { "${it}분" }).joinToString(" ") else "${value}분"
            Comment, Like -> "${value}개"
            Publish -> "${value}편"
            Follow -> "${short(value)}명"
            View -> "${short(value)}회"
        }
        return if (value == 0) "안 함" else "$period $amount"
    }

    private fun short(value: Int) = if (value >= 10_000) "${value / 10_000}만" else numbers.format(value)
}

/** 이대로 이어 가면 언제 어느 등급이 되는지. 서버와 같은 가중치와 상한으로 셈한다. */
internal class PointPlan(private val choice: Map<Habit, Int>) {
    private val gains = Habit.entries.associate { it.activity to it.steps[choice[it] ?: it.start].toDouble() / it.perUnit / it.days } + (Activity.Days to 1.0)

    fun perDay(activity: Activity) = gains.getValue(activity) * activity.weight

    val perDay get() = Activity.entries.sumOf(::perDay)

    fun points(day: Int) = Activity.entries.sumOf { min(gains.getValue(it) * day, it.cap.toDouble()) * it.weight }

    /** 닿는 데 걸리는 날. 상한에 막혀 닿지 못하거나 너무 오래 걸리면 `null` 이다. */
    fun daysTo(points: Int): Int? {
        if (points(LONGEST) < points) return null
        var (low, high) = 0 to LONGEST
        while (low < high) {
            val middle = (low + high) / 2
            if (points(middle) >= points) high = middle else low = middle + 1
        }
        return low
    }

    companion object {
        /** 20년. 그보다 먼 약속은 뜻이 없다. */
        const val LONGEST = 7_300

        fun span(days: Int): String = when {
            days < 60 -> "${days}일"
            days < 730 -> "${ceil(days / 30.4).toInt()}개월"
            else -> "${ceil(days / 365.0).toInt()}년"
        }
    }
}
