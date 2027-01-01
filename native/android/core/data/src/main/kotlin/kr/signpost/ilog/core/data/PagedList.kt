package kr.signpost.ilog.core.data

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kr.signpost.ilog.core.model.Page
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.ErrorCode

sealed interface Phase {
    data object Idle : Phase

    data object Loading : Phase

    data object Loaded : Phase

    data class Failed(val error: ApiError) : Phase
}

data class PagedState<T>(
    val items: List<T> = emptyList(),
    val phase: Phase = Phase.Idle,
    val isLoadingMore: Boolean = false,
    val moreError: ApiError? = null,
    val canLoadMore: Boolean = false,
)

/**
 * 커서 목록의 공통 동작: 첫 로드, 이어 받기, 새로고침, 중복 제거, 늦게 온 응답 버리기.
 * 상태는 메인 스레드에서만 바꾼다.
 */
class PagedList<T>(
    private val key: (T) -> String,
    private val onPage: (List<T>) -> Unit = {},
    private val fetch: suspend (cursor: String?) -> Page<T>,
) {
    private val mutable = MutableStateFlow(PagedState<T>())
    val state: StateFlow<PagedState<T>> = mutable.asStateFlow()
    val items get() = state.value.items

    private var cursor: String? = null
    private var generation = 0

    suspend fun loadIfNeeded() {
        if (state.value.phase == Phase.Idle) reload()
    }

    /** 지난번에 받아 둔 것을 먼저 보여 준다. 이어 받기는 새 목록을 받은 뒤부터 한다. */
    fun seed(saved: List<T>) {
        if (state.value.phase == Phase.Idle && saved.isNotEmpty()) mutable.value = PagedState(saved, Phase.Loaded)
    }

    /** 이미 보이는 목록이 있으면 지우지 않는다. 새로고침이 실패해도 보던 것은 남는다. */
    suspend fun reload() {
        val current = ++generation
        if (items.isEmpty()) mutable.update { it.copy(phase = Phase.Loading) }
        try {
            val page = fetch(null)
            if (current != generation) return
            cursor = null
            mutable.value = PagedState(phase = Phase.Loaded)
            append(page)
        } catch (error: CancellationException) {
            // 화면을 떠나 취소됐다. 돌아오면 다시 받도록 처음 상태로 돌린다.
            if (current == generation) mutable.update { it.copy(phase = if (it.items.isEmpty()) Phase.Idle else Phase.Loaded) }
            throw error
        } catch (error: ApiError) {
            if (current == generation) mutable.update { if (it.items.isEmpty()) it.copy(phase = Phase.Failed(error)) else it.copy(moreError = error) }
        }
    }

    suspend fun loadMore() {
        val from = cursor ?: return
        if (state.value.isLoadingMore || state.value.phase != Phase.Loaded) return
        val current = generation
        mutable.update { it.copy(isLoadingMore = true, moreError = null) }
        try {
            val page = fetch(from)
            if (current == generation) append(page)
        } catch (error: ApiError) {
            if (current != generation) return
            if (error.code == ErrorCode.FeedInvalidCursor) reload() else mutable.update { it.copy(moreError = error) }
        } finally {
            mutable.update { it.copy(isLoadingMore = false) }
        }
    }

    /** 방금 만든 것을 맨 앞에 놓는다. */
    fun add(item: T) = mutable.update { it.copy(items = listOf(item) + it.items) }

    fun update(id: String, change: (T) -> T) = mutable.update { state -> state.copy(items = state.items.map { if (key(it) == id) change(it) else it }) }

    /** 받는 사이 새 글이 올라오면 같은 항목이 두 페이지에 걸칠 수 있다. */
    private fun append(page: Page<T>) {
        if (page.dropped > 0) Trace.fault("network", "목록에서 ${page.dropped}개를 읽지 못함")
        cursor = page.nextCursor.takeIf { it != cursor }
        mutable.update { state ->
            val seen = state.items.mapTo(HashSet(), key)
            state.copy(items = state.items + page.items.filter { seen.add(key(it)) }, canLoadMore = cursor != null)
        }
        onPage(page.items)
    }
}
