package kr.signpost.ilog.feature.watch

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.model.Episode
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.core.model.ReportTarget
import kr.signpost.ilog.core.model.Series
import kr.signpost.ilog.core.model.SeriesDetail
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Shelf
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.FollowButton
import kr.signpost.ilog.shared.LikeCount
import kr.signpost.ilog.shared.SafetyMenu
import kr.signpost.ilog.shared.Thumbnail
import kr.signpost.ilog.shared.UserName
import kr.signpost.ilog.shared.WorkTile
import kr.signpost.ilog.shared.engagement
import kr.signpost.ilog.shared.rememberLikeToggle
import kr.signpost.ilog.shared.rememberShare

/** 무엇을 보고 있는지. 단추보다 제목과 이야기가 먼저 읽히도록 상자 없이 글만 놓는다. */
@Composable
internal fun EpisodeHeader(episode: Episode, series: Series?, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    Column(modifier.padding(horizontal = Theme.gutter), Arrangement.spacedBy(5.dp)) {
        episode.status.notice?.let { notice ->
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                GlyphIcon(Glyph.Lock, size = 13.dp, tint = Theme.danger)
                Text(notice, style = Type.footnote.semibold, color = Theme.danger)
            }
        }
        if (series != null && series.title != episode.title) {
            Row(Modifier.pressable { router.open(Route.Series(series.id)) }.padding(vertical = 3.dp), Arrangement.spacedBy(2.dp), Alignment.CenterVertically) {
                Text("${series.title} ${episode.number}화", style = Type.footnote.semibold, color = Theme.brandBright)
                GlyphIcon(Glyph.ChevronRight, size = 13.dp, tint = Theme.brandBright)
            }
        }
        Text(episode.title, Modifier.semantics { heading() }, style = Type.title2)
        val caption = listOfNotNull(
            series?.workType?.label,
            "조회 ${Format.count(episode.viewCount.value)}회",
            episode.publishedAt?.let { Format.relative(it) },
            episode.ageRating.badge?.let { "${it}세 이상" },
        )
        Text(caption.joinToString(" · "), style = Type.footnote, color = Theme.muted)
        Description(episode)
    }
}

/** 두 줄까지만 보이다가 누르면 펼쳐진다. AI 제작 표기는 접혀 있을 때도 늘 보인다. */
@Composable
private fun Description(episode: Episode) {
    val text = episode.description?.takeIf { it.isNotBlank() }
    val disclosure = episode.aiDisclosure?.takeIf { it.isNotBlank() }
    if (text == null && disclosure == null) return
    var isExpanded by rememberSaveable { mutableStateOf(false) }
    Column(
        Modifier.pressable(label = if (isExpanded) "접기" else "모두 보기") { isExpanded = !isExpanded }.animateContentSize().fillMaxWidth().padding(top = 7.dp),
        Arrangement.spacedBy(6.dp),
    ) {
        text?.let { Text(it, style = Type.subheadline, color = Theme.secondary, maxLines = if (isExpanded) Int.MAX_VALUE else 2, overflow = TextOverflow.Ellipsis) }
        disclosure?.let { Text("AI 제작 표기: $it", style = Type.caption, color = Theme.muted, maxLines = if (isExpanded) Int.MAX_VALUE else 1, overflow = TextOverflow.Ellipsis) }
    }
}

/** 한 줄짜리 행동 줄. 화질과 배속은 영상 위의 조작부에 있다. */
@Composable
internal fun ActionRow(episode: Episode, creator: PublicUser?, onComments: () -> Unit, modifier: Modifier = Modifier) {
    val share = rememberShare()
    val like = engagement(episode.id) { it.like(episode.id, isOn = false, episode.likeCount) }
    val toggle = rememberLikeToggle(episode.id)
    var isOpen by remember { mutableStateOf(false) }
    Column(modifier.padding(horizontal = Theme.gutter)) {
        Hairline()
        Row(Modifier.fillMaxWidth().heightIn(min = 48.dp), Arrangement.spacedBy(24.dp), Alignment.CenterVertically) {
            Action(Glyph.Heart, if (like.count > 0) Format.count(like.count) else "좋아요", if (like.isOn) "좋아요 취소" else "좋아요", isOn = like.isOn) { toggle(like) }
            Action(Glyph.Comment, if (episode.commentCount > 0) Format.count(episode.commentCount) else "댓글", "댓글 보기", onClick = onComments)
            Action(Glyph.Share, "공유") { share(episode.title, Links.watch(episode.id)) }
            Box(Modifier.weight(1f), Alignment.CenterEnd) {
                Action(Glyph.More, null, "더보기") { isOpen = true }
                SafetyMenu(isOpen, { isOpen = false }, ReportTarget(ReportTarget.Kind.Episode, episode.id), creator)
            }
        }
        Hairline()
    }
}

@Composable
private fun Action(glyph: Glyph, text: String?, label: String? = text, isOn: Boolean = false, onClick: () -> Unit) {
    val pop by animateFloatAsState(if (isOn) 1.12f else 1f, spring(Spring.DampingRatioMediumBouncy, Spring.StiffnessMedium), label = "pop")
    Row(Modifier.pressable(label = label, onClick = onClick).fillMaxHeight().widthIn(min = 40.dp), Arrangement.spacedBy(7.dp, if (text == null) Alignment.End else Alignment.Start), Alignment.CenterVertically) {
        GlyphIcon(glyph, Modifier.graphicsLayer { scaleX = pop; scaleY = pop }, size = 21.dp, tint = if (isOn) Theme.brandBright else Theme.text, filled = isOn, description = label.takeIf { text == null })
        text?.let { Text(it, style = Type.footnote.semibold.tabular, color = Theme.secondary, maxLines = 1) }
    }
}

@Composable
internal fun Hairline(modifier: Modifier = Modifier) = Box(modifier.fillMaxWidth().height(1.dp).background(Theme.veil(0.08f)))

@Composable
internal fun CreatorRow(creator: PublicUser, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    Row(modifier.padding(horizontal = Theme.gutter), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Row(Modifier.weight(1f).pressable { router.open(Route.Creator(creator)) }.heightIn(min = 48.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            Avatar(creator.avatarUrl, creator.displayName, 34.dp)
            Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                UserName(creator, style = Type.subheadline.semibold)
                Text("@${creator.handle}", style = Type.caption, color = Theme.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        FollowButton(creator.handle, isCompact = true)
    }
}

/** 이 화면의 작은 제목. 목록보다 앞서 나서지 않는다. */
@Composable
internal fun ListTitle(text: String, modifier: Modifier = Modifier, action: String? = null, onAction: () -> Unit = {}) {
    Row(modifier.padding(horizontal = Theme.gutter).heightIn(min = 40.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, Modifier.weight(1f).semantics { heading() }, style = Type.headline)
        if (action != null) Box(Modifier.pressable(onClick = onAction).heightIn(min = 48.dp), Alignment.CenterEnd) { Text(action, style = Type.footnote.semibold, color = Theme.muted) }
    }
}

@Composable
internal fun EpisodeShelf(detail: SeriesDetail, current: String, creator: PublicUser?) {
    val router = LocalRouter.current
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        ListTitle("회차 ${detail.episodes.size}개", action = "모두 보기") { router.open(Route.Series(detail.series.id, creator)) }
        Shelf(spacing = 10.dp) {
            items(detail.episodes, { it.id }) { episode ->
                val isCurrent = episode.id == current
                WorkTile(
                    EpisodeRef(episode.id, episode.title, episode.thumbUrl ?: detail.series.posterUrl, detail.series.aspectRatio, creator, "episode-$current-${episode.id}"),
                    episode.title,
                    if (isCurrent) "지금 보는 중" else "${episode.number}화",
                    Modifier.width(138.dp).alpha(if (isCurrent) 0.6f else 1f),
                    rating = episode.ageRating,
                    enabled = !isCurrent,
                )
            }
        }
    }
}

/** 이어서 볼 만한 작품 한 줄. 그림은 작게, 제목과 만든 사람은 또렷하게. */
@Composable
internal fun SuggestionRow(item: FeedItem, place: String, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val ref = EpisodeRef(item, place)
    Row(modifier.padding(horizontal = Theme.gutter).pressable { router.open(Route.Watch(ref)) }, Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Thumbnail(item.thumbUrl, Modifier.width(132.dp), duration = item.durationSec, rating = item.ageRating, radius = 10.dp, origin = ref.origin)
        Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
            Text(item.title, style = Type.subheadline.semibold, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(item.creator.displayName, style = Type.caption, color = Theme.secondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("${item.workType.label} · ${Format.relative(item.publishedAt)}", style = Type.caption, color = Theme.muted, maxLines = 1)
                LikeCount(item, color = Theme.muted)
            }
        }
    }
}
