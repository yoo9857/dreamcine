package kr.signpost.ilog.core.data

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.time.Instant
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kr.signpost.ilog.core.model.PublicUser

/** 다시 열 때 필요한 만큼만 담은 시청 기록 한 줄. */
@Serializable
data class HistoryEntry(
    val episodeId: String,
    val title: String,
    val thumbUrl: String? = null,
    val aspectRatio: Double? = null,
    val creator: PublicUser? = null,
    val position: Int,
    val duration: Int,
    val isCompleted: Boolean,
    val watchedAt: Instant,
) {
    val progress get() = if (duration > 0) (position.toFloat() / duration).coerceAtMost(1f) else 0f

    /** 거의 시작하지 않았거나 끝까지 본 것은 이어볼 것이 아니다. */
    val isResumable get() = !isCompleted && position >= 3 && progress < 0.95f
}

/** 이어보기와 시청 기록. 목록을 주는 서버 API 가 없어 이 기기에 계정별로 보관한다. */
@Singleton
class WatchHistory @Inject constructor(@ApplicationContext context: Context, session: SessionStore, @AppScope scope: CoroutineScope) {
    private val saved = PersonalValue(
        files = PersonalFolder(File(context.filesDir, "history"), ListSerializer(HistoryEntry.serializer())),
        empty = emptyList(),
        owner = session.handle,
        scope = scope,
    ) { recent, saved ->
        // 읽는 사이에 본 것이 있으면 그것이 더 새것이다.
        (recent + saved).distinctBy { it.episodeId }.take(LIMIT)
    }
    val entries: StateFlow<List<HistoryEntry>> = saved.value

    operator fun get(episodeId: String) = entries.value.firstOrNull { it.episodeId == episodeId }

    fun record(entry: HistoryEntry) = saved.update { list -> (listOf(entry) + list.filterNot { it.episodeId == entry.episodeId }).take(LIMIT) }

    fun remove(episodeId: String) = saved.update { list -> list.filterNot { it.episodeId == episodeId } }

    fun clear() = saved.update { emptyList() }

    private companion object {
        const val LIMIT = 100
    }
}
