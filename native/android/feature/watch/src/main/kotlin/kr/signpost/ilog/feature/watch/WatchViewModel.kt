package kr.signpost.ilog.feature.watch

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.model.Episode
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.core.model.SearchKind
import kr.signpost.ilog.core.model.SearchResult
import kr.signpost.ilog.core.model.Series
import kr.signpost.ilog.core.model.SeriesDetail
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.core.player.PlayerPool

data class WatchState(
    val phase: Phase = Phase.Loading,
    val episode: Episode? = null,
    val detail: SeriesDetail? = null,
    val creator: PublicUser? = null,
    val suggestions: List<FeedItem> = emptyList(),
) {
    val next get() = episode?.let { detail?.nextAfter(it.id) }
    val isCommentsClosed get() = detail?.series?.commentsOff == true
}

/** 재생기와 영상 아래의 정보. 둘을 따로 불러오므로 정보가 실패해도 영상은 나온다. */
@HiltViewModel(assistedFactory = WatchViewModel.Factory::class)
class WatchViewModel @AssistedInject constructor(
    @Assisted private val ref: EpisodeRef,
    private val api: Api,
    private val catalog: CatalogRepository,
    private val pool: PlayerPool,
) : ViewModel() {
    private val mutable = MutableStateFlow(WatchState(creator = ref.creator))
    val state: StateFlow<WatchState> = mutable.asStateFlow()

    val engine: PlayerEngine = pool.engine(ref, ::reference)
    private var hasStarted = false
    private var loading: Job? = null

    init {
        load()
    }

    /** 화면에 처음 들어왔을 때 한 번만 저절로 재생한다. 다녀온 뒤에는 누를 때까지 기다린다. */
    fun startOnce() {
        if (hasStarted) return
        hasStarted = true
        pool.start(engine)
    }

    fun load() {
        loading?.cancel()
        loading = viewModelScope.launch {
            mutable.update { it.copy(phase = Phase.Loading) }
            launch { suggest() }
            try {
                val episode = state.value.episode ?: api.send(Endpoints.episode(ref.id))
                mutable.update { it.copy(episode = episode) }
                val detail = api.send(Endpoints.series(episode.seriesId))
                mutable.update { it.copy(detail = detail, phase = Phase.Loaded) }
                if (state.value.creator == null) findCreator(detail.series)
            } catch (error: ApiError) {
                // 에피소드를 이미 받았다면 시리즈 정보 없이도 보여 준다.
                mutable.update { it.copy(phase = if (it.episode == null) Phase.Failed(error) else Phase.Loaded) }
            }
        }
    }

    /** 곁들이는 정보라 받지 못하면 자리를 비운다. */
    private suspend fun suggest() {
        try {
            val popular = catalog.popular()
            mutable.update { it.copy(suggestions = popular) }
        } catch (_: ApiError) {
            return
        }
    }

    /** 링크로 들어오면 크리에이터를 모른다. 상세 API 에 없는 정보라 검색으로 찾는다. */
    private suspend fun findCreator(series: Series) {
        try {
            val found = api.send(Endpoints.search(series.title, SearchKind.Series)).items.filterIsInstance<SearchResult.SeriesHit>()
            mutable.update { state -> state.copy(creator = found.firstOrNull { it.seriesId == series.id }?.creator) }
        } catch (_: ApiError) {
            return
        }
    }

    /** 들어올 때 알던 것에 새로 알게 된 것을 채운 값. 시청 기록에 이대로 남는다. */
    private fun reference(): EpisodeRef = state.value.let { known ->
        EpisodeRef(
            ref.id,
            known.episode?.title ?: ref.title,
            ref.thumbUrl ?: known.episode?.thumbUrl ?: known.detail?.series?.posterUrl,
            ref.aspectRatio ?: known.detail?.series?.aspectRatio,
            known.creator,
        )
    }

    override fun onCleared() = engine.release()

    @AssistedFactory
    interface Factory {
        fun create(ref: EpisodeRef): WatchViewModel
    }
}
