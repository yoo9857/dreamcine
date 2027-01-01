package kr.signpost.ilog.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.HistoryEntry
import kr.signpost.ilog.core.model.AgeRating
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.RemoteImage
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.heavy
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.zoom

val FeedItem.caption get() = listOf(creator.displayName, workType.label, Format.relative(publishedAt)).joinToString(" · ")

/** 작품 그림 한 장. 길이, 등급, 본 만큼이 늘 같은 자리에 놓인다. */
@Composable
fun Thumbnail(
    url: String?,
    modifier: Modifier = Modifier,
    ratio: Float = 16f / 9,
    duration: Int? = null,
    rating: AgeRating = AgeRating.All,
    progress: Float? = null,
    radius: Dp = Theme.Radius.medium,
    origin: String? = null,
) {
    Box(modifier.aspectRatio(ratio).clip(RoundedCornerShape(radius))) {
        RemoteImage(url, Modifier.fillMaxSize().zoom(origin, radius))
        Row(Modifier.align(Alignment.BottomEnd).padding(8.dp), Arrangement.spacedBy(6.dp)) {
            rating.badge?.let { Tag(it) }
            duration?.let { Tag(Format.duration(it)) }
        }
        if (progress != null) {
            Box(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(4.dp).background(Theme.veil(0.3f))) {
                Box(Modifier.fillMaxWidth(progress).height(4.dp).background(Theme.brandBright))
            }
        }
    }
}

@Composable
private fun Tag(text: String) {
    Text(text, Modifier.background(Color.Black.copy(alpha = 0.7f), RoundedCornerShape(6.dp)).padding(horizontal = 7.dp, vertical = 3.dp), style = Type.caption.semibold.tabular, color = Color.White)
}

@Composable
fun AgeMark(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier.border(1.dp, Theme.veil(0.7f), RoundedCornerShape(4.dp)).padding(horizontal = 5.dp, vertical = 2.dp), style = Type.caption2.bold, color = Color.White)
}

/** 인기 상위 작품 표시. 순위는 서버의 인기 피드 순서다. */
@Composable
fun PopularBadge(id: String, modifier: Modifier = Modifier) {
    val rank = engagement(id) { it.popularRank(id) } ?: return
    Row(modifier.background(Theme.brand, CircleShape).padding(horizontal = 8.dp, vertical = 4.dp), Arrangement.spacedBy(3.dp), Alignment.CenterVertically) {
        GlyphIcon(Glyph.Flame, size = 11.dp, tint = Color.White, filled = true)
        Text("인기 ${rank}위", style = Type.caption2.heavy, color = Color.White)
    }
}

/** 좋아요 수. 아직 없으면 0 대신 자리를 비운다. */
@Composable
fun LikeCount(item: FeedItem, modifier: Modifier = Modifier, style: TextStyle = Type.caption.semibold, color: Color = Theme.secondary) {
    val count = engagement(item.id) { it.like(item).count }
    if (count <= 0) return
    Row(modifier.clearAndSetSemantics { contentDescription = "좋아요 ${count}개" }, Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
        GlyphIcon(Glyph.Heart, size = (style.fontSize.value * 0.95f).dp, tint = color, filled = true)
        Text(Format.count(count), style = style.tabular, color = color)
    }
}

/** 선반과 작은 격자에 놓이는 작품 한 칸. */
@Composable
fun WorkTile(
    ref: EpisodeRef,
    title: String,
    caption: String,
    modifier: Modifier = Modifier,
    duration: Int? = null,
    rating: AgeRating = AgeRating.All,
    progress: Float? = null,
    ratio: Float = 16f / 9,
    enabled: Boolean = true,
    /** 인기 배지와 좋아요 수를 보여 줄 작품. */
    signals: FeedItem? = null,
) {
    val router = LocalRouter.current
    Column(
        modifier.pressable(enabled) { router.open(Route.Watch(ref)) }.clearAndSetSemantics { contentDescription = "$title, $caption" },
        Arrangement.spacedBy(8.dp),
    ) {
        Box {
            Thumbnail(ref.thumbUrl, Modifier.fillMaxWidth(), ratio, duration, rating, progress, origin = ref.origin)
            signals?.let { PopularBadge(it.id, Modifier.padding(8.dp)) }
        }
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = Type.subheadline.semibold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(caption, Modifier.weight(1f, fill = false), style = Type.caption, color = Theme.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                signals?.let { LikeCount(it) }
            }
        }
    }
}

@Composable
fun WorkTile(item: FeedItem, place: String, modifier: Modifier = Modifier, ratio: Float = 16f / 9, showsSignals: Boolean = false) = WorkTile(
    EpisodeRef(item, place),
    item.title,
    item.creator.displayName,
    modifier,
    item.durationSec,
    item.ageRating,
    ratio = ratio,
    signals = item.takeIf { showsSignals },
)

@Composable
fun ResumeTile(entry: HistoryEntry, place: String, modifier: Modifier = Modifier) = WorkTile(
    EpisodeRef(entry.episodeId, entry.title, entry.thumbUrl, entry.aspectRatio, entry.creator, "$place-${entry.episodeId}"),
    entry.title,
    if (entry.isResumable) "${Format.duration(entry.duration - entry.position)} 남음" else Format.relative(entry.watchedAt),
    modifier,
    progress = if (entry.isCompleted) 1f else entry.progress,
)

/** 목록의 큰 카드. 그림은 작품으로, 얼굴은 채널로 이어진다. */
@Composable
fun FeedCard(item: FeedItem, place: String, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val players = LocalStores.current.players
    LaunchedEffect(item.id) { players.hint(item.id) }
    Column(modifier, Arrangement.spacedBy(12.dp)) {
        val ref = EpisodeRef(item, place)
        Box(Modifier.pressable(label = "${item.title} 재생") { router.open(Route.Watch(ref)) }) {
            Thumbnail(item.thumbUrl, Modifier.fillMaxWidth(), duration = item.durationSec, rating = item.ageRating, origin = ref.origin)
            PopularBadge(item.id, Modifier.padding(10.dp))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Avatar(item.creator.avatarUrl, item.creator.displayName, 38.dp, Modifier.pressable(label = "${item.creator.displayName} 채널") { router.open(Route.Creator(item.creator)) })
            Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
                Text(item.title, style = Type.headline, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(item.caption, style = Type.footnote, color = Theme.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            LikeCount(item, Modifier.padding(top = 3.dp), Type.footnote.semibold)
        }
    }
}
