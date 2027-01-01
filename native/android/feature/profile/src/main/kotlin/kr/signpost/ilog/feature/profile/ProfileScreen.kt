package kr.signpost.ilog.feature.profile

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LocalBottomBarHeight
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.R
import kr.signpost.ilog.designsystem.SectionHeader
import kr.signpost.ilog.designsystem.Shelf
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.isLargeText
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.statusFade
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.ResumeTile
import kr.signpost.ilog.shared.rememberWebOpener

/** 로그인하지 않은 사람의 프로필. 계정, 알림, 스튜디오는 2단계에서 이 자리에 들어온다. */
@Composable
fun ProfileScreen() {
    val router = LocalRouter.current
    val openWeb = rememberWebOpener()
    val history by LocalStores.current.history.entries.collectAsStateWithLifecycle()
    val me by LocalStores.current.session.me.collectAsStateWithLifecycle()
    Column(
        Modifier.fillMaxSize().background(Theme.background).statusFade().verticalScroll(rememberScrollState()).statusBarsPadding().padding(bottom = LocalBottomBarHeight.current + 24.dp),
        Arrangement.spacedBy(28.dp),
        Alignment.CenterHorizontally,
    ) {
        val wide = Modifier.widthIn(max = 680.dp).fillMaxWidth()
        Row(wide.padding(start = Theme.gutter, end = 8.dp, top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("프로필", Modifier.weight(1f).semantics { heading() }, style = Type.title)
            if (me != null) GlyphButton(Glyph.Bell, "알림", { router.open(Route.Notifications) }, size = 23.dp)
            GlyphButton(Glyph.Settings, "관람 설정", { router.open(Route.ViewingSettings) }, size = 23.dp)
        }
        val self = me
        if (self == null) GuestCard(wide.padding(horizontal = 16.dp)) { router.sheet = Sheet.SignIn } else MemberCard(self, wide.padding(horizontal = 16.dp))
        if (history.isNotEmpty()) {
            Column(wide, Arrangement.spacedBy(14.dp)) {
                SectionHeader("최근 본 작품", action = "모두 보기") { router.open(Route.Library) }
                Shelf { items(history.take(10), { it.episodeId }) { ResumeTile(it, "profile", Modifier.width(190.dp)) } }
            }
        }
        Menu(
            wide.padding(horizontal = 16.dp),
            listOf(
                MenuItem(Glyph.Stack, "보관함", "기록, 좋아요, 팔로잉") { router.open(Route.Library) },
                MenuItem(Glyph.Studio, "스튜디오", "웹에서 내 작품 올리기") { openWeb(Links.STUDIO) },
                MenuItem(Glyph.Verified, "크리에이터 등급", "점수와 혜택") { router.open(Route.CreatorTier) },
                MenuItem(Glyph.Search, "검색") { router.open(Route.Search) },
                MenuItem(Glyph.Settings, "관람 설정", "연령, 취향, 데이터") { router.open(Route.ViewingSettings) },
            ),
        )
        Menu(
            wide.padding(horizontal = 16.dp),
            listOf(
                MenuItem(Glyph.Megaphone, "공지사항") { openWeb(Links.NOTICES) },
                MenuItem(Glyph.Film, "공모전과 영화제") { openWeb(Links.OPEN_CALLS) },
                MenuItem(Glyph.Mail, "문의하기") { openWeb(Links.SUPPORT) },
                MenuItem(Glyph.Document, "이용약관") { openWeb(Links.TERMS) },
                MenuItem(Glyph.Shield, "개인정보처리방침") { openWeb(Links.PRIVACY) },
            ),
        )
        Text("버전 ${versionName()}", style = Type.footnote, color = Theme.muted)
    }
}

@Composable
private fun versionName(): String {
    val context = LocalContext.current
    return context.packageManager.getPackageInfo(context.packageName, 0).versionName.orEmpty()
}

private val cardShade = Theme.fade(0f to Color.Black.copy(alpha = 0.1f), 1f to Color.Black.copy(alpha = 0.82f))

@Composable
private fun GuestCard(modifier: Modifier, onSignIn: () -> Unit) {
    Box(modifier.clip(RoundedCornerShape(28.dp)).heightIn(min = 270.dp)) {
        Image(painterResource(R.drawable.cinema), null, Modifier.matchParentSize(), contentScale = ContentScale.Crop)
        Box(Modifier.matchParentSize().background(cardShade))
        Column(Modifier.align(Alignment.BottomStart).padding(22.dp), Arrangement.spacedBy(14.dp)) {
            Text("로그인하고\n이어서 보세요", style = Type.title, color = Color.White)
            Text("보던 위치를 기억하고, 좋아요와 댓글을 남기고, 크리에이터와 이야기할 수 있어요.", style = Type.subheadline, color = Theme.veil(0.85f))
            PrimaryButton("로그인 또는 가입", onSignIn, Modifier.fillMaxWidth())
        }
    }
}

private class MenuItem(val glyph: Glyph, val title: String, val detail: String? = null, val onClick: () -> Unit)

@Composable
private fun Menu(modifier: Modifier, items: List<MenuItem>) {
    Column(modifier.clip(RoundedCornerShape(Theme.Radius.large)).background(Theme.veil(0.06f))) {
        items.forEachIndexed { index, item ->
            if (index > 0) Box(Modifier.padding(start = 60.dp).fillMaxWidth().height(1.dp).background(Theme.line))
            Row(Modifier.fillMaxWidth().pressable(onClick = item.onClick).heightIn(min = 52.dp).padding(horizontal = 18.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                Box(Modifier.width(28.dp), Alignment.Center) { GlyphIcon(item.glyph, size = 20.dp, tint = Theme.brandBright) }
                Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
                    Text(item.title, style = Type.subheadline)
                    if (isLargeText) item.detail?.let { Text(it, style = Type.footnote, color = Theme.muted) }
                }
                if (!isLargeText) item.detail?.let { Text(it, style = Type.footnote, color = Theme.muted) }
                GlyphIcon(Glyph.ChevronRight, size = 16.dp, tint = Theme.muted)
            }
        }
    }
}
