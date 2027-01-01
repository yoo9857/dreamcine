package kr.signpost.ilog.shared

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridItemScope
import androidx.compose.foundation.lazy.grid.LazyGridScope
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.data.PagedList
import kr.signpost.ilog.core.data.PagedState
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.MoreRow
import kr.signpost.ilog.designsystem.Skeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.loadingLabel

/** 휴대폰은 두 칸, 태블릿과 접는 폰은 폭에 맞춰 늘어난다. */
val compactColumns = GridCells.Adaptive(158.dp)

/** 큰 카드. 휴대폰은 한 줄에 하나다. */
val cardColumns = GridCells.Adaptive(300.dp)

/** 한 줄을 통째로 쓰는 칸. 제목, 선반, 안내에 쓴다. */
fun LazyGridScope.wide(key: Any? = null, content: @Composable LazyGridItemScope.() -> Unit) =
    item(key, span = { GridItemSpan(maxLineSpan) }, contentType = "wide", content = content)

/**
 * 목록 하나의 모든 상태: 처음 받는 중, 실패, 비어 있음, 내용, 이어 받는 중, 이어 받기 실패.
 * [shown] 은 받은 것에서 가릴 것을 뺀 것이다.
 */
fun <T : Any> LazyGridScope.paged(
    list: PagedList<T>,
    state: PagedState<T>,
    shown: List<T>,
    key: (T) -> Any,
    retry: () -> Unit,
    retryMore: () -> Unit,
    skeleton: @Composable () -> Unit,
    empty: @Composable () -> Unit,
    item: @Composable LazyGridItemScope.(T) -> Unit,
) {
    when (val phase = state.phase) {
        is Phase.Failed -> wide("failed") {
            RetryWhenOnline(phase.error, retry)
            FailureView(phase.error, retry)
        }
        Phase.Idle, Phase.Loading -> if (state.items.isEmpty()) wide("skeleton") { skeleton() }
        Phase.Loaded -> if (shown.isEmpty() && !state.canLoadMore) wide("empty") { empty() }
    }
    itemsIndexed(shown, { _, value -> key(value) }, contentType = { _, _ -> "item" }) { index, value ->
        // 끝에서 네 번째 항목이 보일 때 미리 받는다.
        if (index >= shown.size - AHEAD && state.moreError == null) LaunchedEffect(shown.size) { list.loadMore() }
        item(value)
    }
    if (shown.isEmpty() && state.canLoadMore) wide("hidden") { LaunchedEffect(state.items.size) { list.loadMore() } }
    if (state.items.isNotEmpty() && (state.isLoadingMore || state.moreError != null)) wide("more") { MoreRow(state.isLoadingMore, state.moreError, retryMore) }
}

private const val AHEAD = 4

@Composable
fun CompactGridSkeleton(modifier: Modifier = Modifier) {
    Column(modifier.fillMaxWidth().loadingLabel(), Arrangement.spacedBy(22.dp)) {
        repeat(3) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                repeat(2) {
                    Column(Modifier.weight(1f), Arrangement.spacedBy(8.dp)) {
                        Skeleton(Modifier.fillMaxWidth().aspectRatio(16f / 9), Theme.Radius.medium)
                        Skeleton(Modifier.size(110.dp, 13.dp))
                        Skeleton(Modifier.size(74.dp, 11.dp))
                    }
                }
            }
        }
    }
}

@Composable
fun CardSkeleton(modifier: Modifier = Modifier, count: Int = 3) {
    Column(modifier.fillMaxWidth().loadingLabel(), Arrangement.spacedBy(30.dp)) {
        repeat(count) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Skeleton(Modifier.fillMaxWidth().aspectRatio(16f / 9), Theme.Radius.medium)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Skeleton(Modifier.size(38.dp), 19.dp)
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Skeleton(Modifier.size(180.dp, 15.dp))
                        Skeleton(Modifier.size(120.dp, 12.dp))
                    }
                }
            }
        }
    }
}
