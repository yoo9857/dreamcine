package kr.signpost.ilog.feature.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.time.Duration.Companion.minutes
import kotlin.time.TimeMark
import kotlin.time.TimeSource
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.joinAll
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.EngagementStore
import kr.signpost.ilog.core.data.FeedSnapshot
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.data.SessionStore
import kr.signpost.ilog.core.data.SnapshotStore
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.FeedKind

data class HomeState(
    val phase: Phase = Phase.Loading,
    val popular: List<FeedItem> = emptyList(),
    val kind: FeedKind = FeedKind.Latest,
    val isRefreshing: Boolean = false,
)

@HiltViewModel
class HomeViewModel @Inject constructor(
    private val catalog: CatalogRepository,
    private val snapshots: SnapshotStore,
    private val session: SessionStore,
    engagement: EngagementStore,
) : ViewModel() {
    private val mutable = MutableStateFlow(HomeState())
    val state: StateFlow<HomeState> = mutable.asStateFlow()
    private val lists = FeedKind.entries.associateWith(catalog::feed)
    private var loadedAt: TimeMark? = null

    init {
        snapshots.load(session.handle.value)?.takeIf { it.popular.isNotEmpty() }?.let { saved ->
            mutable.update { it.copy(phase = Phase.Loaded, popular = saved.popular) }
            list(FeedKind.Latest).seed(saved.latest)
            engagement.note(saved.popular + saved.latest)
            engagement.notePopular(saved.popular)
        }
        // 사람이 바뀌면 좋아요와 팔로잉이 달라진다.
        viewModelScope.launch { session.handle.drop(1).collect { reload() } }
    }

    fun list(kind: FeedKind) = lists.getValue(kind)

    fun select(kind: FeedKind) {
        mutable.update { it.copy(kind = kind) }
        viewModelScope.launch { list(kind).loadIfNeeded() }
    }

    /** 화면에 들어올 때마다 불리지만, 방금 받은 것이면 아무것도 하지 않는다. 보던 자리도 그대로다. */
    fun loadIfStale() {
        if (loadedAt?.let { it.elapsedNow() < freshness } != true) reload()
    }

    fun refresh() {
        mutable.update { it.copy(isRefreshing = true) }
        reload()
    }

    /** 두 목록을 함께 청한다. 차례로 하면 기다림이 두 배가 된다. */
    fun reload() {
        viewModelScope.launch {
            joinAll(launch { loadPopular() }, launch { list(state.value.kind).reload() })
            mutable.update { it.copy(isRefreshing = false) }
            if (state.value.phase != Phase.Loaded) return@launch
            loadedAt = TimeSource.Monotonic.markNow()
            snapshots.save(FeedSnapshot(session.handle.value, state.value.popular, list(FeedKind.Latest).items.take(20)))
        }
    }

    fun reloadList() {
        viewModelScope.launch { list(state.value.kind).reload() }
    }

    fun loadMore() {
        viewModelScope.launch { list(state.value.kind).loadMore() }
    }

    private suspend fun loadPopular() {
        if (state.value.popular.isEmpty()) mutable.update { it.copy(phase = Phase.Loading) }
        try {
            val items = catalog.popular()
            mutable.update { it.copy(phase = Phase.Loaded, popular = items) }
        } catch (error: ApiError) {
            // 이미 보여 준 것이 있으면 실패해도 지우지 않는다.
            mutable.update { if (it.popular.isEmpty()) it.copy(phase = Phase.Failed(error)) else it }
        }
    }

    private companion object {
        /** 이보다 오래 다른 화면에 있다 돌아오면 새 작품이 있는지 본다. */
        val freshness = 5.minutes
    }
}
