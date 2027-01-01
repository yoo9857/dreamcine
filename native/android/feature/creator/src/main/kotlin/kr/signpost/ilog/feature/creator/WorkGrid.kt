package kr.signpost.ilog.feature.creator

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.lazy.grid.LazyGridScope
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.PagedList
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.shared.CardSkeleton
import kr.signpost.ilog.shared.FeedCard
import kr.signpost.ilog.shared.cardColumns
import kr.signpost.ilog.shared.paged
import kr.signpost.ilog.shared.visible

/** 작품 목록 하나를 받는 화면의 공통 동작. */
abstract class WorksViewModel(val works: PagedList<FeedItem>) : ViewModel() {
    init {
        reload()
    }

    fun reload() {
        viewModelScope.launch { works.reload() }
    }

    fun loadMore() {
        viewModelScope.launch { works.loadMore() }
    }
}

/** 채널과 태그가 함께 쓰는 큰 카드 목록. [header] 는 목록 위에 붙는다. */
@Composable
internal fun WorkGrid(model: WorksViewModel, place: String, empty: @Composable () -> Unit, header: LazyGridScope.() -> Unit = {}) {
    val state by model.works.state.collectAsStateWithLifecycle()
    val shown = visible(state.items)
    val top = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val bottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    LazyVerticalGrid(
        cardColumns,
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = top + floatingBarHeight + 8.dp, bottom = bottom + 32.dp),
        horizontalArrangement = Arrangement.spacedBy(18.dp),
        verticalArrangement = Arrangement.spacedBy(30.dp),
    ) {
        header()
        paged(model.works, state, shown, { it.id }, model::reload, model::loadMore, { CardSkeleton() }, empty) { FeedCard(it, place) }
    }
}
