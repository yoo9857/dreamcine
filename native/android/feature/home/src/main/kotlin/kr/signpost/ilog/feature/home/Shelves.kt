package kr.signpost.ilog.feature.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.RemoteImage
import kr.signpost.ilog.designsystem.Shelf
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.zoom
import kr.signpost.ilog.shared.LikeCount

/** 순위 숫자와 포스터를 겹쳐 놓은 인기 줄. 무엇이 앞서는지 글을 읽지 않아도 보인다. */
@Composable
internal fun RankShelf(items: List<FeedItem>) {
    Shelf(spacing = 6.dp) { itemsIndexed(items, { _, item -> item.id }) { index, item -> RankTile(index + 1, item) } }
}

private val poster = RoundedCornerShape(Theme.Radius.medium)
private val posterShade = Theme.fade(0.45f to Color.Transparent, 1f to Color.Black.copy(alpha = 0.85f))
private val topNumber = Brush.verticalGradient(listOf(Theme.brandBright, Theme.brand.copy(alpha = 0.35f)))
private val number = Brush.verticalGradient(listOf(Theme.veil(0.75f), Theme.veil(0.15f)))

@Composable
private fun RankTile(rank: Int, item: FeedItem) {
    val router = LocalRouter.current
    val ref = EpisodeRef(item, "rank")
    Row(
        Modifier.pressable { router.open(Route.Watch(ref)) }.clearAndSetSemantics { contentDescription = "인기 ${rank}위, ${item.title}" },
        // 숫자의 끝이 포스터 뒤로 살짝 들어간다.
        Arrangement.spacedBy((-14).dp),
        Alignment.Bottom,
    ) {
        Text(
            "$rank",
            style = TextStyle(if (rank <= 3) topNumber else number, fontSize = 104.sp, lineHeight = 92.sp, fontWeight = FontWeight.Black, letterSpacing = (-6).sp),
        )
        Box(Modifier.size(118.dp, 160.dp).clip(poster).border(1.dp, Theme.veil(0.12f), poster)) {
            RemoteImage(item.thumbUrl, Modifier.fillMaxSize().zoom(ref.origin, Theme.Radius.medium))
            Box(Modifier.fillMaxSize().background(posterShade))
            Column(Modifier.align(Alignment.BottomStart).padding(10.dp), Arrangement.spacedBy(3.dp)) {
                Text(item.title, style = Type.subheadline.bold, color = Color.White, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(item.workType.label, style = Type.caption2.semibold, color = Theme.veil(0.8f), maxLines = 1)
                    LikeCount(item, style = Type.caption2.semibold, color = Theme.veil(0.8f))
                }
            }
        }
    }
}

@Composable
internal fun CreatorShelf(creators: List<PublicUser>) {
    val router = LocalRouter.current
    Shelf(Modifier.height(108.dp), spacing = 18.dp) {
        items(creators, { it.handle }) { creator ->
            Column(Modifier.width(84.dp).pressable { router.open(Route.Creator(creator)) }, Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) {
                Avatar(creator.avatarUrl, creator.displayName, 76.dp)
                Text(creator.displayName, style = Type.caption.semibold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}
