package kr.signpost.ilog

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.viewmodel.compose.rememberViewModelStoreOwner
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.delay
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.medium
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.feature.account.AccountFlow
import kr.signpost.ilog.navigation.Router
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.CommentsBody
import kr.signpost.ilog.shared.CommentsViewModel

/** 화면 아래에 잠깐 떴다 사라지는 알림. */
@Composable
fun NoticeBanner(router: Router, modifier: Modifier = Modifier) {
    AnimatedContent(
        router.notice,
        modifier.navigationBarsPadding().padding(bottom = TabBarDefaults.height + 8.dp),
        transitionSpec = { fadeIn() + slideInVertically { it / 2 } togetherWith fadeOut() + slideOutVertically { it / 2 } },
        label = "notice",
    ) { notice ->
        if (notice == null) return@AnimatedContent
        LaunchedEffect(notice) {
            delay(3500.milliseconds)
            router.dismiss(notice)
        }
        Row(
            Modifier.padding(horizontal = 24.dp)
                .pressable { router.dismiss(notice) }
                .background(Theme.overlay, RoundedCornerShape(Theme.Radius.large))
                .padding(horizontal = 18.dp, vertical = 14.dp)
                .semantics { liveRegion = LiveRegionMode.Polite },
            Arrangement.spacedBy(10.dp),
            Alignment.CenterVertically,
        ) {
            GlyphIcon(if (notice.isError) Glyph.Warning else Glyph.Check, size = 19.dp, tint = if (notice.isError) Theme.danger else Theme.text)
            Text(notice.text, style = Type.subheadline.medium)
        }
    }
}

/** 로그인과 가입. 화면 전체를 덮고, 끝나면 하려던 자리로 돌아간다. */
@Composable
fun AccountCover(router: Router) {
    AnimatedVisibility(router.sheet == Sheet.SignIn, enter = fadeIn() + slideInVertically { it / 3 }, exit = fadeOut() + slideOutVertically { it / 3 }) {
        AccountFlow { router.sheet = null }
    }
}

/** 화면 위로 올라오는 창. 하나만 뜬다. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppSheets(router: Router) {
    val sheet = router.sheet as? Sheet.Comments ?: return
    ModalBottomSheet(
        onDismissRequest = { router.sheet = null },
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = Theme.elevated,
    ) {
        CommentsSheet(sheet.episodeId)
    }
}

/** 영상을 보면서 여는 댓글창. */
@Composable
private fun ColumnScope.CommentsSheet(episodeId: String) {
    // 창을 닫으면 함께 사라진다. 다시 열면 그사이 달린 댓글까지 새로 받는다.
    val owner = rememberViewModelStoreOwner()
    val model = hiltViewModel<CommentsViewModel, CommentsViewModel.Factory>(owner) { it.create(episodeId) }
    Text("댓글", Modifier.fillMaxWidth().padding(bottom = 12.dp).semantics { heading() }, style = Type.headline, textAlign = TextAlign.Center)
    CommentsBody(model, isClosed = false)
}
