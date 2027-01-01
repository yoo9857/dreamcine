package kr.signpost.ilog.feature.quickwatch

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlin.math.abs
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.model.WorkType
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LocalBottomBarHeight
import kr.signpost.ilog.designsystem.MoreRow
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.Refreshable
import kr.signpost.ilog.designsystem.Skeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.loadingLabel
import kr.signpost.ilog.designsystem.medium
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.RetryWhenOnline
import kr.signpost.ilog.shared.visible

/** 바로보기. 위쪽 탭으로 형식을 고르고, 훑으면 보고 있는 작품이 저절로 움직인다. */
@Composable
fun QuickWatchScreen(model: QuickWatchViewModel = hiltViewModel()) {
    val categories by model.categories.collectAsStateWithLifecycle()
    val isRefreshing by model.isRefreshing.collectAsStateWithLifecycle()
    val pager = rememberPagerState { categories.size }
    val scope = rememberCoroutineScope()
    LifecycleResumeEffect(model) { onPauseOrDispose { model.stop() } }
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        SearchPill()
        CategoryTabs(categories, pager.targetPage) { scope.launch { pager.animateScrollToPage(it) } }
        Box(Modifier.fillMaxWidth().height(1.dp).background(Theme.veil(0.1f)))
        // 형식마다 한 쪽씩. 좌우로 밀어 넘기고, 쪽마다 보던 자리를 기억한다.
        HorizontalPager(pager, Modifier.weight(1f), key = { categories.getOrNull(it)?.wire ?: "ALL" }) { page ->
            Refreshable(isRefreshing, model::refresh) { QuickWatchPage(categories.getOrNull(page), model, isCurrent = page == pager.settledPage) }
        }
    }
}

@Composable
private fun SearchPill() {
    val router = LocalRouter.current
    Row(
        Modifier.padding(horizontal = 12.dp).padding(top = 4.dp).fillMaxWidth().pressable { router.open(Route.Search) }.background(Theme.veil(0.08f), CircleShape).heightIn(min = 48.dp).padding(horizontal = 18.dp),
        Arrangement.spacedBy(10.dp),
        Alignment.CenterVertically,
    ) {
        GlyphIcon(Glyph.Search, size = 18.dp)
        Text("작품, 시리즈, 크리에이터 검색", style = Type.subheadline, color = Theme.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** 형식 탭. 고른 탭이 늘 보이도록 따라 움직인다. */
@Composable
private fun CategoryTabs(categories: List<WorkType?>, selected: Int, onSelect: (Int) -> Unit) {
    val state = rememberLazyListState()
    LaunchedEffect(selected) { state.animateScrollToItem(maxOf(0, selected - 1)) }
    LazyRow(Modifier.fillMaxWidth(), state, PaddingValues(horizontal = Theme.gutter), horizontalArrangement = Arrangement.spacedBy(26.dp)) {
        itemsIndexed(categories, { _, type -> type?.wire ?: "ALL" }) { index, type ->
            val isSelected = index == selected
            val line by animateDpAsState(if (isSelected) 26.dp else 0.dp, label = "line")
            Column(
                Modifier.semantics(mergeDescendants = true) { this.selected = isSelected }.pressable(role = Role.Tab) { onSelect(index) }.heightIn(min = 48.dp),
                Arrangement.spacedBy(6.dp),
                Alignment.CenterHorizontally,
            ) {
                Text(type?.label ?: "전체", Modifier.padding(top = 11.dp), style = if (isSelected) Type.title3.bold else Type.title3.medium, color = if (isSelected) Theme.text else Theme.muted)
                Box(Modifier.size(line, 3.dp).background(Theme.brandBright, CircleShape))
            }
        }
    }
}

@Composable
private fun QuickWatchPage(category: WorkType?, model: QuickWatchViewModel, isCurrent: Boolean) {
    val sort by model.sort.collectAsStateWithLifecycle()
    val list = model.list(sort)
    val state by list.state.collectAsStateWithLifecycle()
    val preview by model.preview.collectAsStateWithLifecycle()
    val items = visible(state.items)
    val isWide = LocalWindowInfo.current.containerDpSize.width >= 600.dp
    val rows = remember(items, category, sort, isWide) {
        RowPlanner.rows(items.filter { category == null || it.workType == category }, RowPlanner.pattern(isWide), keepsOrder = sort == Sort.Popular)
    }
    val scroll = rememberLazyListState()
    FocusEffect(scroll, rows, isCurrent, model)

    LazyColumn(
        Modifier.fillMaxSize(),
        scroll,
        PaddingValues(start = 12.dp, end = 12.dp, top = 8.dp, bottom = LocalBottomBarHeight.current + 24.dp),
        verticalArrangement = Arrangement.spacedBy(28.dp),
    ) {
        item("heading") { Heading(sort, model::select) }
        when (val phase = state.phase) {
            is Phase.Failed -> item("failed") {
                RetryWhenOnline(phase.error, model::reload)
                FailureView(phase.error, model::reload)
            }
            Phase.Loaded -> if (rows.isEmpty()) item("empty") { PromptView(Glyph.Film, "아직 작품이 없어요", "새 작품이 올라오면 여기에 보여요.") }
            else -> if (rows.isEmpty()) item("skeleton") { QuickWatchSkeleton() }
        }
        itemsIndexed(rows, { _, row -> row.id }, { _, row -> row.items.size }) { index, row ->
            if (index >= rows.size - 2 && state.moreError == null) LaunchedEffect(rows.size) { model.loadMore() }
            // 넓은 화면에서는 여러 줄을 함께 보므로 어둡게 하지 않는다.
            val isDim = !isWide && isCurrent && preview.rowId != null && preview.rowId != row.id
            val alpha by animateFloatAsState(if (isDim) 0.5f else 1f, label = "dim")
            Row(Modifier.graphicsLayer { this.alpha = alpha }, Arrangement.spacedBy(12.dp)) {
                row.items.forEach { item ->
                    PreviewCard(item, CardLayout.of(row, isWide), preview.engine?.takeIf { it.ref.id == item.id }, model::toggleSound, { model.handOver(item.id) }, Modifier.weight(1f))
                }
            }
        }
        if (rows.isNotEmpty() && (state.isLoadingMore || state.moreError != null)) item("more") { MoreRow(state.isLoadingMore, state.moreError, model::loadMore) }
    }
}

/**
 * 어느 줄을 보고 있는지 정한다. 기준선은 맨 위에서는 화면 위쪽, 맨 아래에서는 아래쪽에 있어
 * 첫 줄부터 마지막 줄까지 빠짐없이 차례가 온다.
 */
@Composable
private fun FocusEffect(scroll: LazyListState, rows: List<QuickRow>, isCurrent: Boolean, model: QuickWatchViewModel) {
    val focused by remember(scroll) {
        derivedStateOf {
            val info = scroll.layoutInfo
            val shown = info.visibleItemsInfo.filter { it.contentType is Int }
            val last = info.visibleItemsInfo.lastOrNull()
            val reach = when {
                info.totalItemsCount <= 1 || last == null -> 0f
                !scroll.canScrollForward -> 1f
                else -> last.index.toFloat() / info.totalItemsCount
            }
            val line = info.viewportStartOffset + (info.viewportEndOffset - info.viewportStartOffset) * if (scroll.canScrollBackward) 0.25f + 0.5f * reach else 0.25f
            shown.minByOrNull { abs(it.offset + it.size / 2 - line) }?.key as? String
        }
    }
    val lifecycle by LocalLifecycleOwner.current.lifecycle.currentStateFlow.collectAsStateWithLifecycle()
    LaunchedEffect(focused, rows, isCurrent, lifecycle) {
        if (isCurrent && lifecycle == Lifecycle.State.RESUMED) model.focus(rows.firstOrNull { it.id == focused } ?: rows.firstOrNull())
    }
}

@Composable
private fun Heading(sort: Sort, onSelect: (Sort) -> Unit) {
    var isOpen by remember { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(sort.headline, Modifier.weight(1f).semantics { heading() }, style = Type.title3)
        Box {
            Row(Modifier.pressable(label = "정렬 바꾸기") { isOpen = true }.heightIn(min = 48.dp), Arrangement.spacedBy(5.dp), Alignment.CenterVertically) {
                Text(sort.label, style = Type.subheadline.semibold, color = Theme.secondary)
                GlyphIcon(Glyph.ChevronDown, size = 15.dp, tint = Theme.secondary)
            }
            DropdownMenu(isOpen, { isOpen = false }, containerColor = Theme.overlay) {
                Sort.entries.forEach { option ->
                    DropdownMenuItem(
                        { Text(option.label, style = Type.subheadline) },
                        {
                            isOpen = false
                            onSelect(option)
                        },
                        trailingIcon = { if (option == sort) GlyphIcon(Glyph.Check, size = 17.dp) },
                    )
                }
            }
        }
    }
}

@Composable
private fun QuickWatchSkeleton() {
    Column(Modifier.fillMaxWidth().loadingLabel(), Arrangement.spacedBy(34.dp)) {
        repeat(3) {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Skeleton(Modifier.fillMaxWidth().aspectRatio(16f / 9), Theme.Radius.large)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Skeleton(Modifier.size(36.dp), 18.dp)
                    Skeleton(Modifier.width(150.dp).height(14.dp))
                }
            }
        }
    }
}
