package kr.signpost.ilog.feature.library

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.PagedList
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.network.FeedKind
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.shared.CompactGridSkeleton
import kr.signpost.ilog.shared.WorkTile
import kr.signpost.ilog.shared.compactColumns
import kr.signpost.ilog.shared.engagement
import kr.signpost.ilog.shared.paged
import kr.signpost.ilog.shared.visible

@HiltViewModel
internal class MemberWorksViewModel @Inject constructor(catalog: CatalogRepository) : ViewModel() {
    val liked = catalog.liked()
    val following = catalog.feed(FeedKind.Following)

    fun load(list: PagedList<FeedItem>) {
        viewModelScope.launch { list.reload() }
    }

    fun loadMore(list: PagedList<FeedItem>) {
        viewModelScope.launch { list.loadMore() }
    }
}

/** 로그인한 사람의 좋아요와 팔로잉. 좋아요를 거두면 여기서도 바로 사라진다. */
@Composable
internal fun MemberWorks(isLiked: Boolean) {
    val model = hiltViewModel<MemberWorksViewModel>()
    val router = LocalRouter.current
    val list = if (isLiked) model.liked else model.following
    val state by list.state.collectAsStateWithLifecycle()
    val likes = engagement(Unit) { it.likes }
    val shown = visible(state.items).filter { !isLiked || likes[it.id]?.isOn ?: it.isLiked }
    LaunchedEffect(list) { model.load(list) }
    LazyVerticalGrid(
        compactColumns,
        Modifier.fillMaxSize().navigationBarsPadding(),
        contentPadding = PaddingValues(start = Theme.gutter, end = Theme.gutter, top = 6.dp, bottom = 32.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalArrangement = Arrangement.spacedBy(22.dp),
    ) {
        paged(
            list, state, shown, { it.id }, { model.load(list) }, { model.loadMore(list) },
            skeleton = { CompactGridSkeleton() },
            empty = {
                PromptView(if (isLiked) Glyph.Heart else Glyph.People, if (isLiked) "좋아요한 작품이 없어요" else "새 작품이 없어요", "마음에 드는 작품을 만나면 하트를 누르고 크리에이터를 팔로우해 보세요.", action = "작품 둘러보기") {
                    router.back()
                    router.select(AppTab.QuickWatch)
                }
            },
        ) { WorkTile(it, if (isLiked) "liked" else "following", showsSignals = true) }
    }
}
