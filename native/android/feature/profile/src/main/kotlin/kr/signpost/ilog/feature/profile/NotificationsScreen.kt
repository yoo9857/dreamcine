package kr.signpost.ilog.feature.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.PagedList
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.data.Trace
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.InboxItem
import kr.signpost.ilog.core.model.InboxKind
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.MoreRow
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.RowSkeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.RetryWhenOnline

@HiltViewModel
internal class NotificationsViewModel @Inject constructor(private val api: Api) : ViewModel() {
    val list = PagedList(InboxItem::id, ::markRead) { api.send(Endpoints.notifications(it)) }

    init {
        load()
    }

    fun load() {
        viewModelScope.launch { list.reload() }
    }

    fun loadMore() {
        viewModelScope.launch { list.loadMore() }
    }

    /** 본 것은 읽은 것이다. 알리지 못해도 보는 데는 지장이 없다. */
    private fun markRead(items: List<InboxItem>) {
        val unread = items.filter { it.readAt == null }.map(InboxItem::id)
        if (unread.isEmpty()) return
        viewModelScope.launch {
            try {
                api.send(Endpoints.markRead(unread))
            } catch (error: ApiError) {
                Trace.note("inbox", "읽음 표시 보류: ${error.javaClass.simpleName}")
            }
        }
    }
}

private val InboxItem.text
    get() = when (type) {
        InboxKind.NewEpisode -> "팔로우한 크리에이터가 새 작품을 올렸어요."
        InboxKind.NewFollower -> "새 팔로워가 생겼어요."
        InboxKind.NewComment -> "내 작품에 새 댓글이 달렸어요."
        InboxKind.NewLike -> "내 작품을 좋아하는 사람이 생겼어요."
        InboxKind.TranscodeDone -> "올린 영상의 변환이 끝났어요."
        InboxKind.TranscodeFailed -> "영상 변환에 실패했어요. 웹 스튜디오에서 다시 시도해 주세요."
        InboxKind.PublishFailed -> "예약한 작품을 공개하지 못했어요. 웹 스튜디오에서 확인해 주세요."
        InboxKind.SubtitleDone -> "한국어 자막이 완성됐어요."
        InboxKind.SubtitleFailed -> "자막을 만들지 못했어요. 웹 스튜디오에서 다시 시도해 주세요."
        InboxKind.Moderation -> listOfNotNull(
            when (payload.action) {
                "WARN_USER" -> "운영 정책에 따라 경고를 받았어요."
                "HIDE_CONTENT" -> "운영 정책에 따라 콘텐츠가 숨겨졌어요."
                "REMOVE_CONTENT" -> "운영 정책에 따라 콘텐츠가 삭제됐어요."
                "SUSPEND_USER" -> "계정 이용이 정지됐어요."
                else -> "콘텐츠 심사 결과가 도착했어요."
            },
            payload.reason?.let { "사유: $it" },
        ).joinToString(" ")
        InboxKind.Unknown -> "새 소식이 있어요."
    }

private val InboxKind.glyph
    get() = when (this) {
        InboxKind.NewEpisode -> Glyph.Play
        InboxKind.NewFollower -> Glyph.People
        InboxKind.NewComment -> Glyph.Comment
        InboxKind.NewLike -> Glyph.Heart
        InboxKind.TranscodeDone, InboxKind.SubtitleDone -> Glyph.Check
        InboxKind.TranscodeFailed, InboxKind.PublishFailed, InboxKind.SubtitleFailed -> Glyph.Warning
        InboxKind.Moderation -> Glyph.Shield
        InboxKind.Unknown -> Glyph.Bell
    }

@Composable
fun NotificationsScreen() {
    val model = hiltViewModel<NotificationsViewModel>()
    val router = LocalRouter.current
    val state by model.list.state.collectAsStateWithLifecycle()
    FloatingBarScreen(router::back, Modifier.background(Theme.background), title = "알림") {
        LazyColumn(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding(), contentPadding = PaddingValues(top = floatingBarHeight + 4.dp, bottom = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            val phase = state.phase
            when {
                phase is Phase.Failed -> item("failed") {
                    RetryWhenOnline(phase.error, model::load)
                    FailureView(phase.error, model::load)
                }
                state.items.isEmpty() && phase != Phase.Loaded -> item("loading") { RowSkeleton(6, Modifier.padding(horizontal = Theme.gutter), 40.dp, 40.dp, 20.dp) }
                state.items.isEmpty() -> item("empty") { PromptView(Glyph.Bell, "아직 소식이 없어요", "팔로우한 크리에이터의 새 작품과 내 작품의 반응이 여기에 모여요.") }
            }
            itemsIndexed(state.items, { _, item -> item.id }) { index, item ->
                if (index >= state.items.size - 4 && state.moreError == null) LaunchedEffect(state.items.size) { model.loadMore() }
                InboxRow(item) { item.payload.episodeId?.let { router.open(Route.Watch(EpisodeRef(it))) } }
            }
            if (state.items.isNotEmpty() && (state.isLoadingMore || state.moreError != null)) item("more") { MoreRow(state.isLoadingMore, state.moreError, model::loadMore) }
        }
    }
}

@Composable
private fun InboxRow(item: InboxItem, onOpen: () -> Unit) {
    Row(
        Modifier.widthIn(max = Theme.readable).fillMaxWidth().pressable(item.payload.episodeId != null, onClick = onOpen).heightIn(min = 64.dp).padding(horizontal = Theme.gutter, vertical = 9.dp),
        Arrangement.spacedBy(14.dp),
        Alignment.CenterVertically,
    ) {
        Box(Modifier.size(40.dp).background(Theme.veil(0.08f), CircleShape), Alignment.Center) { GlyphIcon(item.type.glyph, size = 19.dp, tint = Theme.brandBright) }
        Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
            Text(item.text, style = Type.subheadline)
            Text(Format.relative(item.createdAt), style = Type.caption, color = Theme.muted)
        }
        if (item.readAt == null) Box(Modifier.size(8.dp).background(Theme.brandBright, CircleShape))
    }
}
