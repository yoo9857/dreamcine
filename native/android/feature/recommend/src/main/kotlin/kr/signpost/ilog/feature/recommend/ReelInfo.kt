package kr.signpost.ilog.feature.recommend

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.data.Recommendation
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.ReportTarget
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.AgeMark
import kr.signpost.ilog.shared.LikeCount
import kr.signpost.ilog.shared.MenuOption
import kr.signpost.ilog.shared.PopularBadge
import kr.signpost.ilog.shared.SafetyMenu
import kr.signpost.ilog.shared.SeekBar
import kr.signpost.ilog.shared.UserName
import kr.signpost.ilog.shared.engagement
import kr.signpost.ilog.shared.rememberFollow
import kr.signpost.ilog.shared.rememberLikeToggle
import kr.signpost.ilog.shared.rememberShare
import kr.signpost.ilog.shared.signedInHandle

@Composable
private fun ReasonChip(text: String) {
    Text(text, Modifier.background(Theme.veil(0.18f), CircleShape).padding(horizontal = 10.dp, vertical = 5.dp), style = Type.caption.semibold, color = Color.White)
}

/** 가로 작품 위쪽의 빈 자리에 놓는 제목. 무슨 작품인지, 왜 나왔는지, 얼마나 긴지가 먼저 보인다. */
@Composable
internal fun ReelTitle(entry: Recommendation, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val item = entry.item
    Column(modifier.fillMaxWidth().pressable(label = "작품 정보 보기") { router.open(Route.Watch(EpisodeRef(item))) }, Arrangement.spacedBy(8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            PopularBadge(item.id)
            ReasonChip(entry.reason)
        }
        Text(item.title, style = Type.title, color = Color.White, maxLines = 2, overflow = TextOverflow.Ellipsis)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            val color = Theme.veil(0.85f)
            Text(item.workType.label, style = Type.footnote.semibold, color = color)
            item.durationSec?.let { Text(Format.duration(it), style = Type.footnote.semibold.tabular, color = color) }
            item.ageRating.badge?.let { AgeMark(it) }
            LikeCount(item, style = Type.footnote.semibold, color = color)
        }
    }
}

@Composable
internal fun ReelCaption(entry: Recommendation, showsTitle: Boolean, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val item = entry.item
    Column(modifier, Arrangement.spacedBy(8.dp)) {
        if (showsTitle) ReasonChip(entry.reason)
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(
                Modifier.weight(1f, fill = false).pressable { router.open(Route.Creator(item.creator)) }.heightIn(min = 48.dp),
                Arrangement.spacedBy(10.dp),
                Alignment.CenterVertically,
            ) {
                Avatar(item.creator.avatarUrl, item.creator.displayName, 34.dp)
                UserName(item.creator)
            }
            ReelFollow(item.creator.handle)
        }
        if (showsTitle) {
            Column(Modifier.pressable(label = "작품 정보 보기") { router.open(Route.Watch(EpisodeRef(item))) }, Arrangement.spacedBy(4.dp)) {
                Text(item.title, style = Type.title3, color = Color.White, maxLines = 2, overflow = TextOverflow.Ellipsis)
                val meta = listOfNotNull(item.workType.label, Format.relative(item.publishedAt), item.ageRating.badge?.let { "${it}세 이상" })
                Text(meta.joinToString(" · "), style = Type.footnote, color = Theme.veil(0.8f))
            }
        }
    }
}

/** 영상 위에서는 채운 버튼이 장면을 가리므로 테두리만 둔다. 이미 팔로우했다면 자리를 비운다. */
@Composable
private fun ReelFollow(handle: String) {
    if (signedInHandle() == handle || engagement(handle) { it.isFollowing(handle) }) return
    Box(Modifier.pressable(onClick = rememberFollow(handle)).heightIn(min = 48.dp), Alignment.Center) {
        Text("팔로우", Modifier.border(1.dp, Theme.veil(0.8f), CircleShape).padding(horizontal = 12.dp, vertical = 6.dp), style = Type.footnote.bold, color = Color.White)
    }
}

@Composable
internal fun ReelActions(item: FeedItem, modifier: Modifier = Modifier) {
    var isOpen by remember { mutableStateOf(false) }
    val router = LocalRouter.current
    val share = rememberShare()
    val like = engagement(item.id) { it.like(item) }
    val toggle = rememberLikeToggle(item.id)
    Column(modifier, Arrangement.spacedBy(6.dp)) {
        Action(Glyph.Heart, if (like.count > 0) Format.count(like.count) else "좋아요", if (like.isOn) "좋아요 취소" else "좋아요", isOn = like.isOn) { toggle(like) }
        Action(Glyph.Comment, "댓글") { router.sheet = Sheet.Comments(item.id) }
        Action(Glyph.Share, "공유") { share(item.title, Links.watch(item.id)) }
        Box {
            Action(Glyph.More, "더보기") { isOpen = true }
            SafetyMenu(isOpen, { isOpen = false }, ReportTarget(ReportTarget.Kind.Episode, item.id), item.creator) {
                MenuOption(Glyph.Info, "작품 정보", {
                    isOpen = false
                    router.open(Route.Watch(EpisodeRef(item)))
                })
            }
        }
    }
}

@Composable
private fun Action(glyph: Glyph, text: String, label: String = text, isOn: Boolean = false, onClick: () -> Unit) {
    Column(Modifier.pressable(label = label, onClick = onClick).widthIn(min = 48.dp).heightIn(min = 48.dp), Arrangement.spacedBy(4.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        GlyphIcon(glyph, size = 25.dp, tint = if (isOn) Theme.brandBright else Color.White, filled = isOn)
        Text(text, style = Type.caption2.semibold.tabular, color = Color.White, maxLines = 1)
    }
}

@Composable
internal fun ReelScrubber(engine: PlayerEngine, onScrub: (Boolean) -> Unit) = SeekBar(engine, onScrub = onScrub)
