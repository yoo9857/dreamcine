package kr.signpost.ilog.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.mutableStateSetOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.PagedList
import kr.signpost.ilog.core.data.PagedState
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.model.Comment
import kr.signpost.ilog.core.model.ReportTarget
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.MoreRow
import kr.signpost.ilog.designsystem.RowSkeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.LocalRouter

/** 댓글 읽고 쓰기. 고치기는 아직 웹에서만 한다. */
@HiltViewModel(assistedFactory = CommentsViewModel.Factory::class)
class CommentsViewModel @AssistedInject constructor(@Assisted private val episodeId: String, private val api: Api) : ViewModel() {
    val list = PagedList(Comment::id) { api.send(Endpoints.comments(episodeId, cursor = it)) }

    /** 답글을 모두 받은 댓글. */
    val expanded = mutableStateSetOf<String>()

    val text = TextFieldState()

    /** 답글을 달고 있는 댓글. 답글의 답글은 없으므로 늘 맨 위 댓글이다. */
    var replyTo by mutableStateOf<Comment?>(null)
    var isSending by mutableStateOf(false)
        private set

    init {
        load()
    }

    /** 실패하면 적던 글이 그대로 남는다. */
    fun send(onFailure: (ApiError) -> Unit) {
        val body = text.text.trim().toString()
        if (body.isEmpty() || isSending) return
        isSending = true
        val parent = replyTo
        viewModelScope.launch {
            try {
                val sent = api.send(Endpoints.postComment(episodeId, body, parent?.id))
                if (parent == null) list.add(sent) else list.update(parent.id) { it.copy(replies = it.replies.orEmpty() + sent) }
                text.clearText()
                replyTo = null
            } catch (error: ApiError) {
                onFailure(error)
            } finally {
                isSending = false
            }
        }
    }

    /** 답글이 달린 댓글은 자리가 남으므로 서버의 답대로 다시 받는다. */
    fun delete(comment: Comment, onFailure: (ApiError) -> Unit) {
        viewModelScope.launch {
            try {
                api.send(Endpoints.deleteComment(comment.id))
                list.reload()
            } catch (error: ApiError) {
                onFailure(error)
            }
        }
    }

    fun load() {
        viewModelScope.launch { list.reload() }
    }

    fun loadMore() {
        viewModelScope.launch { list.loadMore() }
    }

    /** 서버는 답글을 셋까지만 미리 싣는다. 나머지는 누르면 받는다. */
    fun expand(comment: Comment, onFailure: (ApiError) -> Unit) {
        viewModelScope.launch {
            try {
                val replies = mutableListOf<Comment>()
                var cursor: String? = null
                do {
                    val page = api.send(Endpoints.comments(episodeId, comment.id, cursor, limit = 50))
                    replies += page.items
                    cursor = page.nextCursor
                } while (cursor != null && replies.size < MOST_REPLIES)
                list.update(comment.id) { it.copy(replies = replies) }
                expanded += comment.id
            } catch (error: ApiError) {
                onFailure(error)
            }
        }
    }

    @AssistedFactory
    interface Factory {
        fun create(episodeId: String): CommentsViewModel
    }

    private companion object {
        const val MOST_REPLIES = 500
    }
}

/** 댓글 목록과 그 아래에 늘 보이는 입력 자리. 어느 창에 놓이든 모양이 같다. */
@Composable
fun ColumnScope.CommentsBody(model: CommentsViewModel, isClosed: Boolean) {
    val state by model.list.state.collectAsStateWithLifecycle()
    LazyColumn(Modifier.weight(1f).fillMaxWidth(), contentPadding = PaddingValues(top = 6.dp, bottom = 20.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
        comments(model, state, isClosed)
    }
    if (isClosed) return
    Box(Modifier.fillMaxWidth().height(1.dp).background(Theme.veil(0.08f)))
    CommentComposer(model, Modifier.imePadding().navigationBarsPadding().padding(vertical = 4.dp))
}

private fun LazyListScope.comments(model: CommentsViewModel, state: PagedState<Comment>, isClosed: Boolean) {
    val phase = state.phase
    when {
        phase is Phase.Failed -> item("comments-failed") {
            RetryWhenOnline(phase.error, model::load)
            FailureView(phase.error, model::load)
        }
        state.items.isEmpty() && phase != Phase.Loaded -> item("comments-loading") { RowSkeleton(3, Modifier.padding(horizontal = Theme.gutter), 34.dp, 34.dp, 17.dp) }
        state.items.isEmpty() -> item("comments-empty") { NoComments(isClosed) }
    }
    itemsIndexed(state.items, { _, comment -> comment.id }, { _, _ -> "comment" }) { index, comment ->
        if (index >= state.items.size - 4 && state.moreError == null) LaunchedEffect(state.items.size) { model.loadMore() }
        Thread(comment, model)
    }
    if (state.items.isNotEmpty() && (state.isLoadingMore || state.moreError != null)) {
        item("comments-more") { MoreRow(state.isLoadingMore, state.moreError, model::loadMore) }
    }
}

@Composable
private fun NoComments(isClosed: Boolean) {
    Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) {
        Text(if (isClosed) "댓글이 닫혀 있어요" else "아직 댓글이 없어요", style = Type.headline)
        if (!isClosed) Text("이 작품의 첫 감상을 남겨 보세요.", style = Type.subheadline, color = Theme.muted, textAlign = TextAlign.Center)
    }
}

@Composable
private fun Thread(comment: Comment, model: CommentsViewModel) {
    val router = LocalRouter.current
    val blocked = engagement(Unit) { it.blocked }
    if (comment.user.handle in blocked) return
    Column(Modifier.padding(horizontal = Theme.gutter), Arrangement.spacedBy(16.dp)) {
        CommentRow(comment, model, comment)
        val replies = comment.replies.orEmpty().filter { it.user.handle !in blocked }
        if (replies.isNotEmpty()) {
            Column(Modifier.padding(start = 46.dp), Arrangement.spacedBy(16.dp)) {
                replies.forEach { CommentRow(it, model, comment) }
                if (replies.size == Comment.REPLIES_PREVIEW_LIMIT && comment.id !in model.expanded) {
                    Text(
                        "답글 더 보기",
                        Modifier.pressable { model.expand(comment, router::say) }.heightIn(min = 48.dp).padding(vertical = 14.dp),
                        style = Type.footnote.semibold,
                        color = Theme.brandBright,
                    )
                }
            }
        }
    }
}

@Composable
private fun CommentRow(comment: Comment, model: CommentsViewModel, thread: Comment) {
    val router = LocalRouter.current
    val gate = rememberMemberGate()
    val isMine = comment.user.handle == signedInHandle()
    var isOpen by remember { mutableStateOf(false) }
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Avatar(comment.user.avatarUrl.takeUnless { comment.deleted }, if (comment.deleted) "" else comment.user.displayName, 30.dp)
        Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (!comment.deleted) UserName(comment.user, Modifier.weight(1f, fill = false), Type.footnote.semibold)
                Text(Format.relative(comment.createdAt) + if (comment.isEdited) " (수정됨)" else "", style = Type.caption, color = Theme.muted, maxLines = 1)
            }
            SelectionContainer { Text(comment.body, style = Type.subheadline, color = if (comment.deleted) Theme.muted else Theme.text) }
            if (!comment.deleted) {
                Text("답글", Modifier.pressable(label = "답글 달기") { gate { model.replyTo = thread } }.padding(vertical = 8.dp), style = Type.caption.semibold, color = Theme.muted)
            }
        }
        if (!comment.deleted) {
            Box {
                Box(Modifier.pressable(label = "댓글 더보기") { isOpen = true }.size(40.dp), Alignment.TopEnd) { GlyphIcon(Glyph.More, size = 17.dp, tint = Theme.muted, description = "댓글 더보기") }
                SafetyMenu(isOpen, { isOpen = false }, ReportTarget(ReportTarget.Kind.Comment, comment.id), comment.user) {
                    if (isMine) {
                        MenuOption(Glyph.Trash, "댓글 지우기", {
                            isOpen = false
                            model.delete(comment, router::say)
                        }, Theme.danger)
                    }
                }
            }
        }
    }
}
