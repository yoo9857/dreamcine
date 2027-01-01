package kr.signpost.ilog.feature.search

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.clearText
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.PagedList
import kr.signpost.ilog.core.model.SearchKind
import kr.signpost.ilog.core.model.SearchResult
import kr.signpost.ilog.designsystem.Chip
import kr.signpost.ilog.designsystem.ChipBar
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.RowSkeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.CompactGridSkeleton
import kr.signpost.ilog.shared.WorkTile
import kr.signpost.ilog.shared.compactColumns
import kr.signpost.ilog.shared.paged
import kr.signpost.ilog.shared.settings
import kr.signpost.ilog.shared.visible
import kr.signpost.ilog.shared.wide

@Composable
fun SearchScreen(model: SearchViewModel = hiltViewModel()) {
    val state by model.state.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxSize().background(Theme.background).statusBarsPadding().imePadding()) {
        SearchField(model)
        val results = state.results
        if (results == null) Discover(state, model) else Results(results, state.kind, model)
    }
}

@Composable
private fun SearchField(model: SearchViewModel) {
    val isEmpty = model.field.text.isEmpty()
    val router = LocalRouter.current
    val focus = LocalFocusManager.current
    val requester = remember { FocusRequester() }
    // 결과를 보고 돌아왔을 때 자판이 다시 올라와 화면을 가리지 않게 한 번만 연다.
    var hasOpened by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        if (!hasOpened) requester.requestFocus()
        hasOpened = true
    }
    Row(Modifier.padding(start = 4.dp, end = 12.dp, top = 4.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        GlyphButton(Glyph.ChevronLeft, "뒤로", router::back)
        Row(Modifier.weight(1f).background(Theme.veil(0.09f), CircleShape).heightIn(min = 48.dp).padding(start = 16.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            GlyphIcon(Glyph.Search, size = 18.dp, tint = Theme.muted)
            BasicTextField(
                model.field,
                Modifier.weight(1f).focusRequester(requester).semantics { contentDescription = "검색어" },
                textStyle = Type.body.copy(color = Theme.text),
                lineLimits = TextFieldLineLimits.SingleLine,
                cursorBrush = SolidColor(Theme.brandBright),
                keyboardOptions = KeyboardOptions(autoCorrectEnabled = false, imeAction = ImeAction.Search),
                onKeyboardAction = {
                    model.remember()
                    focus.clearFocus()
                },
                decorator = { field ->
                    Box(contentAlignment = Alignment.CenterStart) {
                        if (isEmpty) Text("작품, 시리즈, 크리에이터", style = Type.body, color = Theme.muted, maxLines = 1)
                        field()
                    }
                },
            )
            if (!isEmpty) GlyphButton(Glyph.Close, "지우기", model.field::clearText, size = 17.dp, tint = Theme.secondary)
        }
    }
}

@Composable
private fun bottomSpace() = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding() + 32.dp

@Composable
private fun Results(results: PagedList<SearchResult>, kind: SearchKind, model: SearchViewModel) {
    val state by results.state.collectAsStateWithLifecycle()
    val audience = settings().audience
    val shown = remember(state.items, audience) { state.items.filter { it !is SearchResult.EpisodeHit || audience.allows(it.episode.ageRating) } }
    val grid = remember(results) { LazyGridState() }
    ChipBar(SearchKind.entries, kind, SearchKind::label, model::select, Modifier.padding(bottom = 10.dp))
    LazyVerticalGrid(
        GridCells.Adaptive(320.dp),
        Modifier.fillMaxSize(),
        grid,
        PaddingValues(start = Theme.gutter, end = Theme.gutter, top = 8.dp, bottom = bottomSpace()),
        horizontalArrangement = Arrangement.spacedBy(18.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        paged(
            results, state, shown, { it.id }, model::retry, model::loadMore,
            skeleton = { RowSkeleton(6) },
            empty = { PromptView(Glyph.Search, "${kind.label} 결과가 없어요", "다른 낱말로 찾거나 위에서 종류를 바꿔 보세요.") },
        ) { SearchResultRow(it, onOpen = model::remember) }
    }
}

/** 검색하기 전의 탐색 화면: 최근 검색, 인기 태그, 둘러볼 작품. */
@Composable
private fun Discover(state: SearchState, model: SearchViewModel) {
    val works by model.works.state.collectAsStateWithLifecycle()
    val shown = visible(works.items)
    val recent = settings().recentSearches
    val router = LocalRouter.current
    LazyVerticalGrid(
        compactColumns,
        Modifier.fillMaxSize(),
        rememberLazyGridState(),
        PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = bottomSpace()),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalArrangement = Arrangement.spacedBy(22.dp),
    ) {
        if (recent.isNotEmpty()) wide("recent") { Words("최근 검색", recent, { it }, model::pick, model::forgetAll) }
        if (state.tags.isNotEmpty()) wide("tags") { Words("인기 태그", state.tags, { "#${it.name}" }, { router.open(Route.Tag(it.name)) }) }
        wide("title") { Text("둘러보기", Modifier.semantics { heading() }, style = Type.title3) }
        paged(
            model.works, works, shown, { it.id }, model::reloadWorks, model::loadMoreWorks,
            skeleton = { CompactGridSkeleton() },
            empty = { PromptView(Glyph.Film, "아직 작품이 없어요", "새 작품이 올라오면 여기에 보여요.") },
        ) { WorkTile(it, "discover", showsSignals = true) }
    }
}

@Composable
private fun <T> Words(title: String, values: List<T>, label: (T) -> String, onPick: (T) -> Unit, onClear: (() -> Unit)? = null) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(Modifier.fillMaxWidth().heightIn(min = 40.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            Text(title, Modifier.semantics { heading() }, style = Type.title3)
            if (onClear != null) Text("지우기", Modifier.pressable(onClick = onClear).padding(vertical = 12.dp), style = Type.subheadline, color = Theme.muted)
        }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            values.forEach { value -> Chip(label(value), { onPick(value) }) }
        }
    }
}
