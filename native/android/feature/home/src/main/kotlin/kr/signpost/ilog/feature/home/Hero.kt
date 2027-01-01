package kr.signpost.ilog.feature.home

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.delay
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.RemoteImage
import kr.signpost.ilog.designsystem.Skeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.loadingLabel
import kr.signpost.ilog.designsystem.medium
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.zoom
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.engagement
import kr.signpost.ilog.shared.rememberLikeToggle

@Composable
private fun heroHeight(): Dp = with(LocalDensity.current) { (LocalWindowInfo.current.containerSize.height * 0.56f).toDp().coerceIn(380.dp, 620.dp) }

/** 화면 맨 위까지 꽉 차는 대표작. 옆으로 넘긴다. */
@Composable
internal fun HeroCarousel(items: List<FeedItem>) {
    val pager = rememberPagerState { items.size }
    val players = LocalStores.current.players
    val current = items.getOrNull(pager.settledPage)
    LaunchedEffect(current?.id) {
        // 옆으로 빠르게 넘기는 동안에는 받지 않는다.
        delay(400.milliseconds)
        current?.let { players.prepare(EpisodeRef(it, "hero")) }
    }
    Box(Modifier.fillMaxWidth().height(heroHeight())) {
        HorizontalPager(pager, key = { items[it].id }, beyondViewportPageCount = 1) { HeroPage(items[it]) }
        if (items.size > 1) {
            Row(Modifier.align(Alignment.BottomCenter).clearAndSetSemantics {}, Arrangement.spacedBy(6.dp)) {
                items.indices.forEach { index ->
                    val isCurrent = index == pager.currentPage
                    val width by animateDpAsState(if (isCurrent) 20.dp else 6.dp, label = "dot")
                    Box(Modifier.size(width, 6.dp).background(Theme.text.copy(alpha = if (isCurrent) 1f else 0.3f), CircleShape))
                }
            }
        }
    }
}

private val shade = Theme.fade(
    0f to Color.Black.copy(alpha = 0.62f),
    0.28f to Color.Transparent,
    0.4f to Color.Transparent,
    0.75f to Theme.background.copy(alpha = 0.8f),
    1f to Theme.background,
)

@Composable
private fun HeroPage(item: FeedItem) {
    val router = LocalRouter.current
    val ref = EpisodeRef(item, "hero")
    val open = { router.open(Route.Watch(ref)) }
    Box(Modifier.fillMaxSize().pressable(label = "재생", onClick = open)) {
        RemoteImage(item.thumbUrl, Modifier.fillMaxSize().zoom(ref.origin))
        Box(Modifier.fillMaxSize().background(shade))
        Column(
            Modifier.align(Alignment.BottomCenter).widthIn(max = 560.dp).padding(start = 28.dp, end = 28.dp, bottom = 30.dp),
            Arrangement.spacedBy(14.dp),
            Alignment.CenterHorizontally,
        ) {
            Text(item.title, style = Type.largeTitle, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(item.meta, style = Type.subheadline.medium, color = Theme.secondary, textAlign = TextAlign.Center, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                PrimaryButton("재생", open, Modifier.widthIn(min = 150.dp), Glyph.Play)
                LikeCircle(item)
            }
        }
    }
}

private val FeedItem.meta
    get() = listOfNotNull(workType.label, creator.displayName, durationSec?.let(Format::duration), ageRating.badge?.let { "${it}세 이상" }).joinToString(" · ")

@Composable
private fun LikeCircle(item: FeedItem) {
    val like = engagement(item.id) { it.like(item) }
    val toggle = rememberLikeToggle(item.id)
    GlyphButton(
        Glyph.Heart,
        if (like.isOn) "좋아요 취소" else "좋아요",
        { toggle(like) },
        size = 21.dp,
        tint = if (like.isOn) Theme.brandBright else Theme.text,
        back = Theme.veil(0.14f),
        backSize = 48.dp,
        filled = like.isOn,
    )
}

@Composable
internal fun HeroSkeleton() {
    Column(
        Modifier.fillMaxWidth().height(heroHeight()).background(Theme.fade(0f to Theme.overlay, 1f to Theme.background)).padding(bottom = 30.dp).loadingLabel(),
        Arrangement.spacedBy(14.dp, Alignment.Bottom),
        Alignment.CenterHorizontally,
    ) {
        Skeleton(Modifier.size(220.dp, 34.dp))
        Skeleton(Modifier.size(150.dp, 16.dp))
        Skeleton(Modifier.size(190.dp, 48.dp), 24.dp)
    }
}
