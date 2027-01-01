package kr.signpost.ilog.feature.series

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.HistoryEntry
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.model.Episode
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.core.model.ReportTarget
import kr.signpost.ilog.core.model.SeriesDetail
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.GlassButton
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.Refreshable
import kr.signpost.ilog.designsystem.RowSkeleton
import kr.signpost.ilog.designsystem.Skeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.ambient
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.RetryWhenOnline
import kr.signpost.ilog.shared.SafetyMenu
import kr.signpost.ilog.shared.Thumbnail
import kr.signpost.ilog.shared.rememberShare
import kr.signpost.ilog.shared.settings

sealed interface SeriesState {
    data object Loading : SeriesState

    data class Failed(val error: ApiError) : SeriesState

    data class Loaded(val detail: SeriesDetail, val isRefreshing: Boolean = false) : SeriesState
}

@HiltViewModel(assistedFactory = SeriesViewModel.Factory::class)
class SeriesViewModel @AssistedInject constructor(@Assisted private val id: String, private val api: Api) : ViewModel() {
    private val mutable = MutableStateFlow<SeriesState>(SeriesState.Loading)
    val state: StateFlow<SeriesState> = mutable.asStateFlow()

    init {
        load()
    }

    fun load() {
        viewModelScope.launch {
            mutable.value = SeriesState.Loading
            mutable.value = try {
                SeriesState.Loaded(api.send(Endpoints.series(id)))
            } catch (error: ApiError) {
                SeriesState.Failed(error)
            }
        }
    }

    /** 보이던 것은 두고 새로 받는다. 받지 못해도 보던 것이 남는다. */
    fun refresh() {
        val before = mutable.value as? SeriesState.Loaded ?: return load()
        viewModelScope.launch {
            mutable.value = before.copy(isRefreshing = true)
            mutable.value = try {
                SeriesState.Loaded(api.send(Endpoints.series(id)))
            } catch (_: ApiError) {
                before
            }
        }
    }

    @AssistedFactory
    interface Factory {
        fun create(id: String): SeriesViewModel
    }
}

@Composable
fun SeriesScreen(id: String, creator: PublicUser?) {
    val model = hiltViewModel<SeriesViewModel, SeriesViewModel.Factory>(key = "series-$id") { it.create(id) }
    val state by model.state.collectAsStateWithLifecycle()
    val router = LocalRouter.current
    val share = rememberShare()
    var isOpen by remember { mutableStateOf(false) }
    val detail = (state as? SeriesState.Loaded)?.detail
    FloatingBarScreen(
        router::back,
        Modifier.ambient(detail?.series?.posterUrl),
        actions = { haze ->
            if (detail != null) {
                GlassButton(Glyph.Share, "공유", haze, { share(detail.series.title, Links.series(id)) })
                Box {
                    GlassButton(Glyph.More, "더보기", haze, { isOpen = true })
                    SafetyMenu(isOpen, { isOpen = false }, ReportTarget(ReportTarget.Kind.Series, id), creator)
                }
            }
        },
    ) {
        when (val shown = state) {
            SeriesState.Loading -> SeriesSkeleton()
            is SeriesState.Failed -> {
                RetryWhenOnline(shown.error, model::load)
                FailureView(shown.error, model::load, Modifier.align(Alignment.Center))
            }
            is SeriesState.Loaded -> Refreshable(shown.isRefreshing, model::refresh, indicator = Modifier.statusBarsPadding()) { SeriesContent(shown.detail, creator) }
        }
    }
}

@Composable
private fun SeriesContent(detail: SeriesDetail, creator: PublicUser?) {
    val router = LocalRouter.current
    val audience = settings().audience
    val history by LocalStores.current.history.entries.collectAsStateWithLifecycle()
    val watched = remember(history) { history.associateBy { it.episodeId } }
    val series = detail.series
    // 등급이 높은 회차도 표시와 함께 모두 보여 준다. 빠진 번호가 왜 없는지 궁금해지지 않는다. 열면 연령 안내가 막는다.
    val start = remember(detail, audience, history) { startingPoint(detail.episodes.filter { audience.allows(it.ageRating) }.ifEmpty { detail.episodes }, history) }
    fun reference(episode: Episode) = EpisodeRef(episode.id, episode.title, episode.thumbUrl ?: series.posterUrl, series.aspectRatio, creator, "series-${episode.id}")

    LazyColumn(
        Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding(),
        contentPadding = PaddingValues(start = Theme.gutter, end = Theme.gutter, top = floatingBarHeight, bottom = 32.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        val wide = Modifier.widthIn(max = 760.dp).fillMaxWidth()
        series.posterUrl?.let { poster -> item("poster") { Thumbnail(poster, wide, rating = series.ageRating, radius = Theme.Radius.large) } }
        item("about") {
            Column(wide, Arrangement.spacedBy(8.dp)) {
                Text(series.title, Modifier.semantics { heading() }, style = Type.largeTitle)
                val meta = listOf(series.workType.label, "${series.episodeCount}화", if (series.isCompleted) "완결" else "연재 중", "조회 ${Format.count(series.totalViews.value)}회")
                Text(meta.joinToString(" · "), style = Type.subheadline, color = Theme.secondary)
                series.synopsis?.takeIf { it.isNotBlank() }?.let { Text(it, Modifier.padding(top = 4.dp), style = Type.body) }
            }
        }
        if (start != null) item("start") {
            val label = if (watched[start.id] == null) "첫 화부터 보기" else "${start.number}화 이어보기"
            PrimaryButton(label, { router.open(Route.Watch(reference(start))) }, wide, Glyph.Play)
        }
        items(detail.episodes, { it.id }) { episode -> EpisodeRow(episode, reference(episode), watched[episode.id], wide) }
    }
}

/** 보던 화가 있으면 그 화, 없으면 첫 화. */
private fun startingPoint(episodes: List<Episode>, history: List<HistoryEntry>): Episode? {
    val last = history.firstOrNull { entry -> entry.isResumable && episodes.any { it.id == entry.episodeId } }
    return episodes.firstOrNull { it.id == last?.episodeId } ?: episodes.firstOrNull()
}

@Composable
private fun EpisodeRow(episode: Episode, ref: EpisodeRef, watched: HistoryEntry?, modifier: Modifier) {
    val router = LocalRouter.current
    Row(modifier.pressable { router.open(Route.Watch(ref)) }, Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
        Thumbnail(ref.thumbUrl, Modifier.width(132.dp), rating = episode.ageRating, progress = watched?.let { if (it.isCompleted) 1f else it.progress }, radius = Theme.Radius.small, origin = ref.origin)
        Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
            Text("${episode.number}화", style = Type.caption.semibold, color = Theme.brandBright)
            Text(episode.title, style = Type.headline, maxLines = 2, overflow = TextOverflow.Ellipsis)
            episode.publishedAt?.let { Text(Format.relative(it), style = Type.footnote, color = Theme.muted) }
        }
    }
}

@Composable
private fun SeriesSkeleton() {
    Column(Modifier.statusBarsPadding().padding(horizontal = Theme.gutter).padding(top = floatingBarHeight), Arrangement.spacedBy(18.dp)) {
        Skeleton(Modifier.fillMaxWidth().aspectRatio(16f / 9), Theme.Radius.large)
        Skeleton(Modifier.size(220.dp, 28.dp))
        RowSkeleton(3, leadingWidth = 120.dp, leadingHeight = 68.dp)
    }
}
