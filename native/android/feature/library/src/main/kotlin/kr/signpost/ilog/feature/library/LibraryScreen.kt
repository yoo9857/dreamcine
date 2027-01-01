package kr.signpost.ilog.feature.library

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.HistoryEntry
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.designsystem.ChipBar
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.SectionHeader
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.Router
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.ClearHistoryDialog
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.MenuOption
import kr.signpost.ilog.shared.Thumbnail
import kr.signpost.ilog.shared.signedInHandle

private enum class Kind(val label: String) { History("시청 기록"), Liked("좋아요"), Following("팔로잉") }

/** 다시 찾게 되는 것들. 시청 기록은 이 기기에 있어 로그인하지 않아도 쓴다. */
@Composable
fun LibraryScreen() {
    val router = LocalRouter.current
    val history by LocalStores.current.history.entries.collectAsStateWithLifecycle()
    var kind by rememberSaveable { mutableStateOf(Kind.History) }
    var confirmsClear by remember { mutableStateOf(false) }
    FloatingBarScreen(router::back, Modifier.background(Theme.background), title = "보관함") {
        Column(Modifier.fillMaxSize().statusBarsPadding().padding(top = floatingBarHeight + 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            ChipBar(Kind.entries, kind, Kind::label, { kind = it }, Modifier.fillMaxWidth().padding(bottom = 10.dp))
            when {
                kind == Kind.History -> LazyColumn(Modifier.fillMaxSize().navigationBarsPadding(), contentPadding = PaddingValues(bottom = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    watched(history, router) { confirmsClear = true }
                }
                signedInHandle() != null -> MemberWorks(isLiked = kind == Kind.Liked)
                kind == Kind.Liked -> SignInPrompt(Glyph.Heart, "좋아요를 누른 작품을 한곳에 모아 드려요.")
                else -> SignInPrompt(Glyph.People, "팔로우한 크리에이터의 새 작품을 놓치지 마세요.")
            }
        }
    }
    if (confirmsClear) ClearHistoryDialog { confirmsClear = false }
}

private fun LazyListScope.watched(history: List<HistoryEntry>, router: Router, onClear: () -> Unit) {
    if (history.isEmpty()) {
        item("empty") {
            PromptView(Glyph.Clock, "아직 본 작품이 없어요", "보다 멈춘 작품이 여기에 모이고, 멈춘 곳부터 이어서 볼 수 있어요.", action = "추천 작품 보기") {
                router.back()
                router.select(AppTab.Recommend)
            }
        }
        return
    }
    item("title") { SectionHeader("최근 본 작품", readable, action = "모두 지우기", onAction = onClear) }
    items(history, { it.episodeId }) { WatchedRow(it, readable.animateItem()) }
}

private val readable = Modifier.widthIn(max = 760.dp).fillMaxWidth()

@Composable
private fun SignInPrompt(glyph: Glyph, message: String) {
    val router = LocalRouter.current
    PromptView(glyph, "로그인하면 볼 수 있어요", message, action = "로그인") { router.sheet = Sheet.SignIn }
}

@Composable
private fun WatchedRow(entry: HistoryEntry, modifier: Modifier) {
    val router = LocalRouter.current
    val history = LocalStores.current.history
    var isOpen by remember { mutableStateOf(false) }
    val ref = EpisodeRef(entry.episodeId, entry.title, entry.thumbUrl, entry.aspectRatio, entry.creator, "history-${entry.episodeId}")
    Row(modifier.padding(start = Theme.gutter, end = 8.dp).padding(vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
        Row(Modifier.weight(1f).pressable { router.open(Route.Watch(ref)) }, Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
            Thumbnail(entry.thumbUrl, Modifier.width(132.dp), progress = if (entry.isCompleted) 1f else entry.progress, radius = 10.dp, origin = ref.origin)
            Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
                Text(entry.title, style = Type.subheadline.semibold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                entry.creator?.let { Text(it.displayName, style = Type.caption, color = Theme.secondary, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                val left = if (entry.isResumable) "${Format.duration(maxOf(0, entry.duration - entry.position))} 남음" else Format.relative(entry.watchedAt)
                Text(left, style = Type.caption, color = Theme.muted)
            }
        }
        Box {
            GlyphButton(Glyph.More, "${entry.title} 메뉴", { isOpen = true }, size = 18.dp, tint = Theme.muted)
            DropdownMenu(isOpen, { isOpen = false }, containerColor = Theme.overlay) {
                MenuOption(Glyph.Trash, "기록에서 지우기", {
                    isOpen = false
                    history.remove(entry.episodeId)
                }, Theme.danger)
            }
        }
    }
}
