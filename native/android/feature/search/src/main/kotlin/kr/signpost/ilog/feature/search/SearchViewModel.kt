package kr.signpost.ilog.feature.search

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.PagedList
import kr.signpost.ilog.core.data.SettingsStore
import kr.signpost.ilog.core.model.SearchKind
import kr.signpost.ilog.core.model.SearchResult
import kr.signpost.ilog.core.model.TrendingTag
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.core.network.FeedKind

data class SearchState(
    val kind: SearchKind = SearchKind.Episode,
    /** 아직 찾기 전이면 `null` 이고, 그때는 둘러보기를 보여 준다. */
    val results: PagedList<SearchResult>? = null,
    val tags: List<TrendingTag> = emptyList(),
)

@HiltViewModel
class SearchViewModel @Inject constructor(private val api: Api, private val settings: SettingsStore, catalog: CatalogRepository) : ViewModel() {
    /** 입력 중인 글. 자판과 바로 이어져 있어 한글 조합이 끊기지 않는다. */
    val field = TextFieldState()
    val works = catalog.feed(FeedKind.Popular)
    private val mutable = MutableStateFlow(SearchState())
    val state: StateFlow<SearchState> = mutable.asStateFlow()

    /** 손으로 고른 것은 기다리지 않고 바로 찾는다. */
    private var isPicked = false
    private val text get() = field.text.toString().trim()

    init {
        reloadWorks()
        viewModelScope.launch { loadTags() }
        viewModelScope.launch {
            combine(snapshotFlow { text }, state.map { it.kind }, ::Pair).distinctUntilChanged().collectLatest { (text, kind) -> search(text, kind) }
        }
    }

    fun pick(text: String) {
        isPicked = true
        field.setTextAndPlaceCursorAtEnd(text)
    }

    fun select(kind: SearchKind) {
        isPicked = true
        mutable.update { it.copy(kind = kind) }
    }

    /** 글자마다 보내지 않고 입력이 잠깐 멈췄을 때 한 번 보낸다. 새 입력이 오면 이전 검색은 취소된다. */
    private suspend fun search(text: String, kind: SearchKind) {
        if (text.length < SHORTEST) return mutable.update { it.copy(results = null) }
        if (!isPicked) delay(pause)
        isPicked = false
        val list = PagedList(SearchResult::id) { api.send(Endpoints.search(text, kind, it)) }
        mutable.update { it.copy(results = list) }
        list.reload()
    }

    /** 실제로 결과를 열었거나 찾기를 눌렀을 때만 남긴다. 입력하다 지나간 글자는 남기지 않는다. */
    fun remember() {
        text.takeIf { it.length >= SHORTEST }?.let(settings::addSearch)
    }

    fun forgetAll() = settings.update { it.copy(recentSearches = emptyList()) }

    fun retry() {
        viewModelScope.launch { state.value.results?.reload() }
    }

    fun loadMore() {
        viewModelScope.launch { state.value.results?.loadMore() }
    }

    fun reloadWorks() {
        viewModelScope.launch { works.reload() }
    }

    fun loadMoreWorks() {
        viewModelScope.launch { works.loadMore() }
    }

    private suspend fun loadTags() {
        try {
            val tags = api.send(Endpoints.trendingTags()).items
            mutable.update { it.copy(tags = tags) }
        } catch (_: ApiError) {
            // 곁들이는 줄이라 받지 못하면 비워 둔다.
            return
        }
    }

    private companion object {
        /** 서버 규칙: 2자 이상 50자 이하. */
        const val SHORTEST = 2
        val pause = 300.milliseconds
    }
}
