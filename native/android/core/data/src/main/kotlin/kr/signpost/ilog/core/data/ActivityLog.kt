package kr.signpost.ilog.core.data

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import java.time.LocalDate
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer

/** 하루치 합계. 무엇을 언제 눌렀는지 하나하나 남기지 않고 더한 값만 둔다. */
@Serializable
data class ActivityDay(val watchSeconds: Double = 0.0, val completed: Int = 0) {
    operator fun plus(other: ActivityDay) = ActivityDay(watchSeconds + other.watchSeconds, completed + other.completed)
}

/** 동의한 사람의 활동 합계. 이 기기에만 계정별로 있고 서버로 보내지 않는다. */
@Singleton
class ActivityLog @Inject constructor(@ApplicationContext context: Context, private val settings: SettingsStore, session: SessionStore, @AppScope scope: CoroutineScope) {
    private val saved = PersonalValue(
        files = PersonalFolder(File(context.filesDir, "activity"), MapSerializer(String.serializer(), ActivityDay.serializer())),
        empty = emptyMap(),
        owner = session.handle,
        scope = scope,
    ) { recent, saved ->
        // 읽는 사이에 더해진 것이 있으면 합친다.
        saved + recent.mapValues { (day, value) -> value + (saved[day] ?: ActivityDay()) }
    }

    /** 날짜(2026-12-31)마다의 합계. */
    val days: StateFlow<Map<String, ActivityDay>> = saved.value

    fun record(seconds: Double, isCompleted: Boolean = false, today: LocalDate = LocalDate.now()) {
        if (!settings.now.recordsActivity || (seconds <= 0 && !isCompleted)) return
        val oldest = today.minusDays(KEPT_DAYS).toString()
        val added = ActivityDay(seconds.coerceAtLeast(0.0), if (isCompleted) 1 else 0)
        saved.update { map -> (map + (today.toString() to (map[today.toString()] ?: ActivityDay()) + added)).filterKeys { it >= oldest } }
    }

    fun clear() = saved.update { emptyMap() }

    companion object {
        /** 석 달이 지난 합계는 지운다. */
        private const val KEPT_DAYS = 90L

        /** 오늘까지 이레. 활동이 없던 날도 0 으로 채운다. */
        fun week(days: Map<String, ActivityDay>, today: LocalDate = LocalDate.now()) =
            (6L downTo 0L).map { today.minusDays(it) }.map { it to (days[it.toString()] ?: ActivityDay()) }

        /** 하루도 빠지지 않고 본 날수. 오늘 아직 안 봤다고 끊긴 것으로 치지 않는다. */
        fun streak(days: Map<String, ActivityDay>, today: LocalDate = LocalDate.now()): Int {
            fun watched(date: LocalDate) = (days[date.toString()]?.watchSeconds ?: 0.0) > 0
            val start = if (watched(today)) today else today.minusDays(1)
            return generateSequence(start) { it.minusDays(1) }.takeWhile(::watched).count()
        }
    }
}
