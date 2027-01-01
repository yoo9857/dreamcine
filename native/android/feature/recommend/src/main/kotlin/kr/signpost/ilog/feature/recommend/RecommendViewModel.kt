package kr.signpost.ilog.feature.recommend

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.mapNotNull
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.EngagementStore
import kr.signpost.ilog.core.data.Recommendation
import kr.signpost.ilog.core.data.Recommender
import kr.signpost.ilog.core.data.SessionStore
import kr.signpost.ilog.core.data.SettingsStore
import kr.signpost.ilog.core.data.SnapshotStore
import kr.signpost.ilog.core.data.Taste
import kr.signpost.ilog.core.data.WatchHistory
import kr.signpost.ilog.core.model.Episode
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.SeriesDetail
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.core.network.FeedKind
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.core.player.PlayerPhase
import kr.signpost.ilog.core.player.PlayerPool

enum class Mode(val label: String, val feed: FeedKind) { ForYou("추천", FeedKind.Popular), Following("팔로잉", FeedKind.Following) }

data class RecommendState(
    val entries: List<Recommendation> = emptyList(),
    val engines: Map<String, PlayerEngine> = emptyMap(),
    /** 시리즈마다의 회차. 보고 있는 작품의 것만 미리 받는다. */
    val series: Map<String, SeriesDetail> = emptyMap(),
    val seriesErrors: Map<String, ApiError> = emptyMap(),
) {
    fun episodesOf(item: FeedItem): SeriesDetail? = series[item.series.id]
}

/** 한 편씩 넘겨 보는 추천. 지금 보는 영상과 바로 앞뒤만 재생기를 갖고, 다음 영상은 미리 받아 둔다. */
@HiltViewModel(assistedFactory = RecommendViewModel.Factory::class)
class RecommendViewModel @AssistedInject constructor(
    @Assisted private val mode: Mode,
    catalog: CatalogRepository,
    snapshots: SnapshotStore,
    session: SessionStore,
    private val settings: SettingsStore,
    private val engagement: EngagementStore,
    private val history: WatchHistory,
    private val api: Api,
    private val pool: PlayerPool,
) : ViewModel() {
    val list = catalog.feed(mode.feed)
    private val mutable = MutableStateFlow(RecommendState())
    val state: StateFlow<RecommendState> = mutable.asStateFlow()
    private var currentId: String? = null
    private var isVisible = false

    init {
        // 지난번 목록이 있으면 곧바로 재생하고, 새 목록은 보는 동안 뒤에 잇는다.
        if (mode == Mode.ForYou) list.seed(snapshots.load(session.handle.value)?.popular.orEmpty())
        absorb()
        reload()
        viewModelScope.launch { settings.state.mapNotNull { it?.audience }.distinctUntilChanged().drop(1).collect { startOver() } }
    }

    /** 관람 연령이 바뀌면 이미 받아 둔 영상과 회차도 새 기준으로 다시 고른다. */
    private fun startOver() {
        state.value.engines.values.forEach(PlayerEngine::release)
        mutable.value = RecommendState()
        currentId = null
        absorb()
    }

    fun reload() {
        viewModelScope.launch {
            list.reload()
            absorb()
        }
    }

    fun focus(id: String) {
        currentId = id
        arrange()
        val entry = entry(id) ?: return
        viewModelScope.launch { loadSeries(entry.item) }
        viewModelScope.launch {
            if (state.value.entries.run { size - indexOfFirst { it.id == id } } <= AHEAD) {
                list.loadMore()
                absorb()
            }
        }
    }

    fun setVisible(visible: Boolean) {
        isVisible = visible
        arrange()
    }

    /** 지금 보는 것은 재생하고, 앞뒤는 첫 장면까지만 받아 두고, 나머지는 놓아준다. 안 보이는 동안에는 하나만 쥐고 있는다. */
    private fun arrange() {
        val entries = state.value.entries
        val index = entries.indexOfFirst { it.id == currentId }
        if (index < 0) return
        val window = if (isVisible) entries.subList(maxOf(0, index - 1), minOf(entries.size, index + 1 + LOOKAHEAD)) else listOf(entries[index])
        val kept = window.mapTo(HashSet()) { it.id }
        state.value.engines.filterKeys { it !in kept }.values.forEach(PlayerEngine::release)
        val engines = window.associate { it.id to (state.value.engines[it.id] ?: make(it)) }
        mutable.update { it.copy(engines = engines) }
        engines.forEach { (id, engine) ->
            when {
                id == currentId && isVisible -> pool.start(engine)
                engine.state.value.isPlaying -> engine.pause()
                engine.state.value.phase == PlayerPhase.Idle && isVisible -> engine.load(autoplay = false)
            }
        }
    }

    private fun make(entry: Recommendation) = pool.engine(EpisodeRef(entry.item)).also { it.isLooping = !hasNext(entry) }

    // 회차

    /** 고른 관람 연령을 넘는 회차는 목록에도, 이어 보기에도 나오지 않는다. */
    suspend fun loadSeries(item: FeedItem) {
        if (item.series.id in state.value.series) return
        try {
            val audience = settings.now.audience
            val detail = api.send(Endpoints.series(item.series.id)).let { all -> all.copy(episodes = all.episodes.filter { audience.allows(it.ageRating) }) }
            mutable.update { it.copy(series = it.series + (item.series.id to detail), seriesErrors = it.seriesErrors - item.series.id) }
            state.value.entries.forEach { entry -> state.value.engines[entry.id]?.isLooping = !hasNext(entry) }
        } catch (error: ApiError) {
            mutable.update { it.copy(seriesErrors = it.seriesErrors + (item.series.id to error)) }
        }
    }

    fun retrySeries(item: FeedItem) {
        mutable.update { it.copy(seriesErrors = it.seriesErrors - item.series.id) }
        viewModelScope.launch { loadSeries(item) }
    }

    /** 화면은 그대로 두고 이 자리의 영상만 다른 회차로 바꾼다. */
    fun play(episode: Episode, id: String) {
        val entry = entry(id)?.takeIf { it.item.id != episode.id } ?: return
        val changed = entry.copy(item = entry.item.replacedBy(episode, state.value.series[episode.seriesId]?.series?.posterUrl))
        state.value.engines[id]?.release()
        mutable.update { state -> state.copy(entries = state.entries.map { if (it.id == id) changed else it }, engines = state.engines - id) }
        arrange()
    }

    /** 한 화가 끝나면 다음 화로 이어진다. 마지막 화는 되풀이한다. */
    fun advance(id: String) {
        val entry = entry(id) ?: return
        state.value.episodesOf(entry.item)?.nextAfter(entry.item.id)?.let { play(it, id) }
    }

    private fun hasNext(entry: Recommendation) = state.value.episodesOf(entry.item)?.nextAfter(entry.item.id) != null

    private fun entry(id: String) = state.value.entries.firstOrNull { it.id == id }

    /** 이미 보여 준 순서는 바꾸지 않는다. 넘기는 도중에 다음 영상이 바뀌면 길을 잃는다. */
    private fun absorb() {
        val known = state.value.entries.mapTo(HashSet()) { it.id }
        val audience = settings.now.audience
        val fresh = list.items.filter { it.id !in known && audience.allows(it.ageRating) }
        if (fresh.isEmpty()) return
        val ranked = if (mode == Mode.ForYou) Recommender.rank(fresh, taste()) else fresh.map { Recommendation(it.id, it, Recommender.FOLLOWING) }
        mutable.update { it.copy(entries = it.entries + ranked) }
        if (currentId == null) ranked.firstOrNull()?.let { focus(it.id) } else arrange()
    }

    private fun taste(): Taste = engagement.state.value.let { known ->
        Taste(
            following = known.follows.filterValues { it }.keys,
            likedCreators = known.likedCreators,
            history = if (settings.now.recordsActivity) history.entries.value else emptyList(),
            genreWorks = settings.now.genreWorks,
            formats = settings.now.taste?.formats.orEmpty(),
        )
    }

    override fun onCleared() = state.value.engines.values.forEach(PlayerEngine::release)

    @AssistedFactory
    interface Factory {
        fun create(mode: Mode): RecommendViewModel
    }

    private companion object {
        const val LOOKAHEAD = 2
        const val AHEAD = 4
    }
}
