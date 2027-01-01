package kr.signpost.ilog.feature.recommend

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.HistoryEntry
import kr.signpost.ilog.core.data.Recommendation
import kr.signpost.ilog.core.model.Episode
import kr.signpost.ilog.core.model.SeriesDetail
import kr.signpost.ilog.designsystem.ChipBar
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.RemoteImage
import kr.signpost.ilog.designsystem.RowSkeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.Thumbnail

/** 한 번에 보여 주는 번호 수. */
private const val GROUP = 30
private const val GRID_FROM = 12

/** 재생 막대 바로 위의 "에피소드 보기". 누르면 아래에서 회차를 고르는 창이 올라온다. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun EpisodeBar(entry: Recommendation, state: RecommendState, model: RecommendViewModel, modifier: Modifier = Modifier) {
    var isPicking by remember { mutableStateOf(false) }
    val detail = state.episodesOf(entry.item)
    val error = state.seriesErrors[entry.item.series.id]
    val number = detail?.episodes?.firstOrNull { it.id == entry.item.id }?.number
    Row(
        modifier.fillMaxWidth().pressable(label = "에피소드 보기") { isPicking = true }.padding(vertical = 4.dp).background(Theme.veil(0.12f), RoundedCornerShape(12.dp)).heightIn(min = 40.dp).padding(horizontal = 14.dp),
        Arrangement.spacedBy(10.dp),
        Alignment.CenterVertically,
    ) {
        GlyphIcon(Glyph.Stack, size = 17.dp, tint = Color.White)
        Text("에피소드 보기", style = Type.footnote.bold, color = Color.White)
        Text(if (detail != null && number != null) "${number}화 / 총 ${detail.episodes.size}화" else "", Modifier.weight(1f), style = Type.footnote.tabular, color = Theme.veil(0.75f), maxLines = 1)
        GlyphIcon(Glyph.ChevronUp, size = 16.dp, tint = Theme.veil(0.75f))
    }
    if (isPicking) {
        ModalBottomSheet({ isPicking = false }, shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp), containerColor = Theme.elevated) {
            when {
                detail != null -> Picker(entry, detail) {
                    isPicking = false
                    model.play(it, entry.id)
                }
                error != null -> FailureView(error, { model.retrySeries(entry.item) })
                else -> RowSkeleton(3, Modifier.padding(20.dp), 120.dp, 68.dp)
            }
        }
    }
}

/** 회차가 많으면 번호판, 적으면 그림이 있는 목록으로 보여 준다. */
@Composable
private fun Picker(entry: Recommendation, detail: SeriesDetail, onPick: (Episode) -> Unit) {
    val history by LocalStores.current.history.entries.collectAsStateWithLifecycle()
    val watched = remember(history) { history.associateBy { it.episodeId } }
    Row(Modifier.padding(start = 20.dp, end = 20.dp, bottom = 14.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
        RemoteImage(detail.series.posterUrl ?: entry.item.thumbUrl, Modifier.size(54.dp).clip(RoundedCornerShape(12.dp)))
        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(detail.series.title, style = Type.headline, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text("총 ${detail.episodes.size}화 · ${if (detail.series.isCompleted) "완결" else "연재 중"}", style = Type.subheadline, color = Theme.secondary)
        }
    }
    Box(Modifier.fillMaxWidth().height(1.dp).background(Theme.line))
    if (detail.episodes.size > GRID_FROM) Numbers(entry, detail, watched, onPick) else Pictures(entry, detail, watched, onPick)
}

private val HistoryEntry.shown get() = if (isCompleted) 1f else progress

@Composable
private fun Pictures(entry: Recommendation, detail: SeriesDetail, watched: Map<String, HistoryEntry>, onPick: (Episode) -> Unit) {
    LazyColumn(contentPadding = PaddingValues(horizontal = 10.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        items(detail.episodes, { it.id }) { episode ->
            val isCurrent = episode.id == entry.item.id
            Row(
                Modifier.fillMaxWidth().semantics(mergeDescendants = true) { selected = isCurrent }.pressable { onPick(episode) }
                    .background(Theme.veil(if (isCurrent) 0.09f else 0f), RoundedCornerShape(16.dp)).padding(10.dp),
                Arrangement.spacedBy(14.dp),
                Alignment.CenterVertically,
            ) {
                Thumbnail(episode.thumbUrl ?: detail.series.posterUrl ?: entry.item.thumbUrl, Modifier.width(120.dp), rating = episode.ageRating, progress = watched[episode.id]?.shown, radius = Theme.Radius.small)
                Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
                    Text("${episode.number}화", style = Type.caption.bold, color = Theme.brandBright)
                    Text(episode.title, style = Type.headline, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    if (isCurrent) {
                        Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
                            GlyphIcon(Glyph.Wave, size = 13.dp, tint = Theme.secondary)
                            Text("재생 중", style = Type.caption.semibold, color = Theme.secondary)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Numbers(entry: Recommendation, detail: SeriesDetail, watched: Map<String, HistoryEntry>, onPick: (Episode) -> Unit) {
    val groups = remember(detail) { detail.episodes.chunked(GROUP) }
    var group by remember(detail) { mutableIntStateOf(maxOf(0, detail.episodes.indexOfFirst { it.id == entry.item.id } / GROUP)) }
    if (groups.size > 1) ChipBar(groups.indices.toList(), group, { "${groups[it].first().number}~${groups[it].last().number}화" }, { group = it }, Modifier.padding(top = 14.dp))
    LazyVerticalGrid(
        GridCells.Adaptive(54.dp),
        contentPadding = PaddingValues(20.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        items(groups[group], { it.id }) { episode ->
            val isCurrent = episode.id == entry.item.id
            Box(
                Modifier.semantics(mergeDescendants = true) {
                    selected = isCurrent
                    contentDescription = "${episode.number}화, ${episode.title}"
                }.pressable { onPick(episode) }.clip(RoundedCornerShape(12.dp)).background(if (isCurrent) Theme.brand else Theme.veil(0.08f)).heightIn(min = 54.dp).fillMaxWidth(),
                Alignment.Center,
            ) {
                Text("${episode.number}", style = Type.headline.tabular)
                watched[episode.id]?.let { Box(Modifier.align(Alignment.BottomStart).fillMaxWidth(it.shown).height(3.dp).background(Theme.brandBright)) }
            }
        }
    }
}
