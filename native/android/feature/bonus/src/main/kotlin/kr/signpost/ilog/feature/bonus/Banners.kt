package kr.signpost.ilog.feature.bonus

import androidx.annotation.DrawableRes
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.layout
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt
import kr.signpost.ilog.core.model.Boost
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.VipMark
import kr.signpost.ilog.designsystem.heavy
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.tabular

/** 지금 이 사람에게 뜻이 있는 배너만 넘겨 본다. 알릴 것이 없으면 자리도 없다. 저절로 넘어가지 않아 읽는 도중에 바뀌지 않는다. */
@Composable
internal fun Banners(boost: Boost?, offersVip: Boolean, onBoost: () -> Unit, onVip: () -> Unit, modifier: Modifier = Modifier) {
    val pages = buildList<@Composable () -> Unit> {
        if (offersVip) {
            add {
                Banner(DesignR.drawable.art_banner_vip, "크레딧 없이\n모두 보기", "광고 없이 마음껏", onVip) { VipMark(height = 26.dp) }
            }
        }
        if (boost != null) {
            add {
                Banner(DesignR.drawable.art_banner_new, "처음 14일은\n크레딧 ${boost.multiplier}배", "출석과 시청 보너스가 두 배", onBoost) {
                    Text("${boost.daysLeft()}일 남음", style = Type.footnote.heavy.tabular, color = Theme.vip)
                }
            }
        }
    }
    if (pages.isEmpty()) return
    val pager = rememberPagerState { pages.size }
    Box(modifier.padding(horizontal = Theme.gutter).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Theme.elevated)) {
        LimitedFontScale { HorizontalPager(pager, beyondViewportPageCount = 1) { pages[it]() } }
        if (pages.size > 1) Dots(pager, Modifier.align(Alignment.BottomEnd).padding(12.dp))
    }
}

@Composable
private fun Banner(@DrawableRes art: Int, title: String, note: String, onClick: () -> Unit, mark: @Composable () -> Unit) {
    Box(Modifier.pressable(onClick = onClick).fillMaxWidth().atLeast(3.2f)) {
        Image(painterResource(art), null, Modifier.matchParentSize(), Alignment.CenterEnd, ContentScale.Crop)
        Box(Modifier.matchParentSize().background(readable))
        Column(Modifier.align(Alignment.CenterStart).fillMaxWidth(0.58f).padding(start = 16.dp, top = 12.dp, bottom = 12.dp), Arrangement.spacedBy(3.dp)) {
            mark()
            Text(title, style = Type.headline.heavy, maxLines = 2)
            Text(note, style = Type.caption, color = Theme.secondary, maxLines = 2)
        }
    }
}

/** 좁은 화면에서 글이 그림에 걸쳐도 읽히게 왼쪽을 어둡게 받친다. */
private val readable = Brush.horizontalGradient(0.3f to Theme.background.copy(alpha = 0.55f), 0.62f to Color.Transparent)

/** 그림의 비율이 바닥이고, 큰 글자를 쓰면 글에 맞춰 더 높아진다. */
private fun Modifier.atLeast(ratio: Float) = layout { content, limits ->
    val placed = content.measure(limits.copy(minHeight = limits.constrainHeight((limits.maxWidth / ratio).roundToInt())))
    layout(placed.width, placed.height) { placed.place(0, 0) }
}

@Composable
private fun Dots(pager: PagerState, modifier: Modifier) {
    Row(modifier, Arrangement.spacedBy(4.dp)) {
        repeat(pager.pageCount) { page ->
            val isHere = page == pager.currentPage
            Box(Modifier.width(if (isHere) 12.dp else 5.dp).height(5.dp).background(if (isHere) Theme.text else Theme.veil(0.35f), CircleShape))
        }
    }
}
