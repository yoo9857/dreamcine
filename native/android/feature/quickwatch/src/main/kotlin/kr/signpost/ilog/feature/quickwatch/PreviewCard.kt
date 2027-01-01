package kr.signpost.ilog.feature.quickwatch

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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlin.time.Clock
import kotlin.time.Duration.Companion.days
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.RemoteImage
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.heavy
import kr.signpost.ilog.designsystem.medium
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.zoom
import kr.signpost.ilog.shared.AgeMark
import kr.signpost.ilog.shared.PopularBadge
import kr.signpost.ilog.shared.UserName
import kr.signpost.ilog.shared.VideoSurface
import kr.signpost.ilog.shared.engagement
import kr.signpost.ilog.shared.rememberLikeToggle
import kr.signpost.ilog.shared.rememberShare

/** 한 줄에 몇 개가 놓이는지에 따라 달라지는 모양. 같은 줄의 카드는 높이가 같아야 한다. */
internal data class CardLayout(val ratio: Float, val isTile: Boolean) {
    val radius get() = if (isTile) 18.dp else Theme.Radius.large

    companion object {
        fun of(row: QuickRow, isWide: Boolean): CardLayout {
            val isTile = row.items.size > 1
            val ratio = when {
                isTile && row.isPortrait -> 9f / 16
                row.isPortrait || (isTile && !isWide) -> 4f / 5
                else -> 16f / 9
            }
            return CardLayout(ratio, isTile)
        }
    }
}

private val shade = Theme.fade(0.45f to Color.Transparent, 1f to Color.Black.copy(alpha = 0.82f))

/** 영상 위에 제목을 얹은 카드. 보고 있는 줄만 밝고 움직인다. */
@Composable
internal fun PreviewCard(item: FeedItem, layout: CardLayout, preview: PlayerEngine?, onToggleSound: () -> Unit, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val ref = EpisodeRef(item, "quick")
    val shape = RoundedCornerShape(layout.radius)
    val pad = if (layout.isTile) 13.dp else 18.dp
    Column(modifier, Arrangement.spacedBy(8.dp)) {
        Box {
            Box(
                Modifier.pressable(label = "${item.title} 재생") {
                    onOpen()
                    router.open(Route.Watch(ref))
                }.fillMaxWidth().aspectRatio(layout.ratio).clip(shape).border(1.dp, Theme.veil(0.1f), shape),
            ) {
                RemoteImage(item.thumbUrl, Modifier.fillMaxSize().zoom(ref.origin, layout.radius))
                preview?.let { VideoSurface(it, Modifier.fillMaxSize(), fills = true) }
                Box(Modifier.fillMaxSize().background(shade))
                Badges(item, Modifier.padding(if (layout.isTile) 10.dp else 14.dp))
                Caption(item, layout.isTile, Modifier.align(Alignment.BottomStart).padding(horizontal = pad).padding(bottom = pad))
                preview?.let { PreviewProgress(it, Modifier.align(Alignment.BottomStart)) }
            }
            preview?.let { SoundButton(it, onToggleSound, Modifier.align(Alignment.TopEnd).padding(if (layout.isTile) 2.dp else 8.dp)) }
        }
        CardFooter(item, layout.isTile)
    }
}

@Composable
private fun Badges(item: FeedItem, modifier: Modifier) {
    Column(modifier, Arrangement.spacedBy(6.dp)) {
        PopularBadge(item.id)
        if (Clock.System.now() - item.publishedAt < 14.days) {
            Text("새 작품", Modifier.background(Color.Black.copy(alpha = 0.55f), CircleShape).padding(horizontal = 9.dp, vertical = 4.dp), style = Type.caption2.bold, color = Color.White)
        }
    }
}

@Composable
private fun Caption(item: FeedItem, isTile: Boolean, modifier: Modifier) {
    Column(modifier, Arrangement.spacedBy(4.dp)) {
        Text(item.title, style = (if (isTile) Type.headline else Type.title2).heavy, color = Color.White, maxLines = 2, overflow = TextOverflow.Ellipsis)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            val meta = listOfNotNull(item.workType.label, item.durationSec?.let(Format::duration)).joinToString(" · ")
            Text(meta, style = (if (isTile) Type.caption else Type.subheadline).medium, color = Theme.veil(0.85f), maxLines = 1)
            item.ageRating.badge?.let { AgeMark(it) }
        }
    }
}

/** 위치를 읽는 곳을 그리기 단계로 좁혀, 1초에 네 번 카드 전체가 다시 그려지지 않게 한다. */
@Composable
private fun PreviewProgress(engine: PlayerEngine, modifier: Modifier) {
    val position by engine.position.collectAsStateWithLifecycle()
    val state by engine.state.collectAsStateWithLifecycle()
    Box(modifier.fillMaxWidth().height(3.dp).background(Theme.veil(0.25f))) {
        Box(
            Modifier.fillMaxSize().graphicsLayer {
                transformOrigin = TransformOrigin(0f, 0.5f)
                scaleX = if (state.durationMs > 0) (position.toFloat() / state.durationMs).coerceIn(0f, 1f) else 0f
            }.background(Theme.brandBright),
        )
    }
}

@Composable
private fun SoundButton(engine: PlayerEngine, onToggle: () -> Unit, modifier: Modifier) {
    val state by engine.state.collectAsStateWithLifecycle()
    if (!state.isReady) return
    GlyphButton(
        if (state.isMuted) Glyph.SoundOff else Glyph.SoundOn,
        if (state.isMuted) "소리 켜기" else "소리 끄기",
        onToggle,
        modifier,
        size = 17.dp,
        tint = Color.White,
        back = Color.Black.copy(alpha = 0.5f),
        backSize = 36.dp,
    )
}

/** 카드 아래의 크리에이터와 바로 할 수 있는 일. */
@Composable
private fun CardFooter(item: FeedItem, isTile: Boolean) {
    val router = LocalRouter.current
    val share = rememberShare()
    val like = engagement(item.id) { it.like(item) }
    val toggle = rememberLikeToggle(item.id)
    Row(Modifier.padding(horizontal = 6.dp), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
        Row(
            Modifier.weight(1f).pressable { router.open(Route.Creator(item.creator)) }.heightIn(min = 48.dp),
            Arrangement.spacedBy(if (isTile) 8.dp else 11.dp),
            Alignment.CenterVertically,
        ) {
            Avatar(item.creator.avatarUrl, item.creator.displayName, if (isTile) 26.dp else 36.dp)
            Column {
                UserName(item.creator, style = (if (isTile) Type.caption else Type.subheadline).semibold)
                if (!isTile) Text(Format.relative(item.publishedAt), style = Type.caption, color = Theme.muted)
            }
        }
        Row(
            Modifier.pressable(label = if (like.isOn) "좋아요 취소" else "좋아요") { toggle(like) }.heightIn(min = 48.dp).widthIn(min = if (isTile) 34.dp else 48.dp),
            Arrangement.spacedBy(5.dp, Alignment.CenterHorizontally),
            Alignment.CenterVertically,
        ) {
            GlyphIcon(Glyph.Heart, size = if (isTile) 18.dp else 21.dp, tint = if (like.isOn) Theme.brandBright else Theme.text, filled = like.isOn)
            if (like.count > 0 || !isTile) {
                Text(if (like.count > 0) Format.count(like.count) else "좋아요", style = (if (isTile) Type.caption else Type.subheadline).semibold.tabular, color = Theme.secondary)
            }
        }
        if (!isTile) GlyphButton(Glyph.Share, "공유", { share(item.title, Links.watch(item.id)) }, size = 21.dp)
    }
}
