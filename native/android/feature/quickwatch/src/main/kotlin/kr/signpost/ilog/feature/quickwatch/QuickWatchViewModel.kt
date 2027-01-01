package kr.signpost.ilog.feature.quickwatch

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.Connectivity
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.WorkType
import kr.signpost.ilog.core.network.FeedKind
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.core.player.PlayerPool

enum class Sort(val label: String, val headline: String, val kind: FeedKind) {
    Latest("최신순", "새로 올라온 작품", FeedKind.Latest),
    Popular("인기순", "지금 많이 보는 작품", FeedKind.Popular),
}

data class PreviewState(val engine: PlayerEngine? = null, val rowId: String? = null)

/** 훑어보는 동안 지금 보는 카드 하나만 소리 없이 재생한다. */
@HiltViewModel
class QuickWatchViewModel @Inject constructor(catalog: CatalogRepository, private val pool: PlayerPool, private val connectivity: Connectivity) : ViewModel() {
    private val lists = Sort.entries.associateWith { catalog.feed(it.kind) }
    private val order = MutableStateFlow(Sort.Latest)
    private val showing = MutableStateFlow(PreviewState())
    private val pulling = MutableStateFlow(false)
    private var turning: Job? = null
    private var isMuted = true

    val sort: StateFlow<Sort> = order.asStateFlow()
    val preview: StateFlow<PreviewState> = showing.asStateFlow()
    val isRefreshing: StateFlow<Boolean> = pulling.asStateFlow()

    /** 실제로 작품이 있는 형식만 탭으로 만든다. 정렬을 바꿔도 탭이 사라지지 않게 받은 것을 모두 본다. `null` 은 전체다. */
    val categories: StateFlow<List<WorkType?>> = combine(lists.values.map { it.state }) { states ->
        val types = states.flatMapTo(HashSet()) { state -> state.items.map { it.workType } }
        listOf(null) + WorkType.entries.filter { it in types }
    }.stateIn(viewModelScope, SharingStarted.Eagerly, listOf(null))

    init {
        // 최신순으로 볼 때도 인기 배지를 붙이려면 인기 순서를 알아야 한다. 지금 보는 목록을 먼저 받는다.
        viewModelScope.launch {
            list(order.value).loadIfNeeded()
            lists.values.forEach { it.loadIfNeeded() }
        }
    }

    fun list(sort: Sort) = lists.getValue(sort)

    fun select(sort: Sort) {
        stop()
        order.value = sort
        viewModelScope.launch { list(sort).loadIfNeeded() }
    }

    fun reload() {
        viewModelScope.launch { list(order.value).reload() }
    }

    fun refresh() {
        viewModelScope.launch {
            pulling.value = true
            list(order.value).reload()
            pulling.value = false
        }
    }

    fun loadMore() {
        viewModelScope.launch { list(order.value).loadMore() }
    }

    /** 손이 멈춘 줄만 재생한다. 빠르게 지나가는 카드를 모두 받으면 느려지고 데이터만 쓴다. */
    fun focus(row: QuickRow?) {
        if (row == null || !connectivity.allowsPreloading) return stop()
        if (row.id == showing.value.rowId) return
        stop()
        showing.update { it.copy(rowId = row.id) }
        turning = viewModelScope.launch {
            delay(settle)
            var index = 0
            while (isActive) {
                show(row.items[index++ % row.items.size])
                // 한 줄에 둘이 있으면 번갈아 움직인다.
                if (row.items.size == 1) return@launch
                delay(turn)
            }
        }
    }

    private fun show(item: FeedItem) {
        val next = pool.preview(EpisodeRef(item)).also { it.setMuted(isMuted) }
        showing.value.engine?.release()
        showing.update { it.copy(engine = next) }
        pool.start(next)
    }

    fun toggleSound() {
        isMuted = !isMuted
        showing.value.engine?.setMuted(isMuted)
    }

    fun stop() {
        turning?.cancel()
        showing.value.engine?.release()
        showing.value = PreviewState()
    }

    /** 누른 작품이 미리보기 중이면 그 재생기를 그대로 넘긴다. 보던 장면부터 소리와 함께 이어진다. */
    fun handOver(id: String) {
        turning?.cancel()
        val engine = showing.value.engine
        if (engine?.ref?.id == id && engine.state.value.isReady) pool.adopt(engine) else engine?.release()
        showing.value = PreviewState()
    }

    override fun onCleared() = stop()

    private companion object {
        val settle = 220.milliseconds
        val turn = 5.seconds
    }
}
