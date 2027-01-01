package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.RewardsState
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.LocalBottomBarHeight
import kr.signpost.ilog.designsystem.Refreshable
import kr.signpost.ilog.designsystem.SectionHeader
import kr.signpost.ilog.designsystem.Shelf
import kr.signpost.ilog.designsystem.Skeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.loadingLabel
import kr.signpost.ilog.designsystem.statusFade
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.RetryWhenOnline
import kr.signpost.ilog.shared.WorkTile
import kr.signpost.ilog.shared.hasWallet
import kr.signpost.ilog.shared.settings
import kr.signpost.ilog.shared.visible

/** 크레딧을 모으고 작품을 보는 데 쓰는 곳. 가진 것, 오늘 모을 것, 볼 작품이 위에서부터 한 흐름으로 놓인다. */
@Composable
fun BonusScreen(model: BonusViewModel = hiltViewModel()) {
    val state by LocalStores.current.rewards.state.collectAsStateWithLifecycle()
    val works by model.works.collectAsStateWithLifecycle()
    val isRefreshing by model.isRefreshing.collectAsStateWithLifecycle()
    var showsGuide by remember { mutableStateOf(false) }
    LifecycleResumeEffect(model) {
        model.refresh()
        onPauseOrDispose {}
    }
    Refreshable(isRefreshing, model::pull, Modifier.background(Theme.background), Modifier.statusBarsPadding()) {
        Column(
            Modifier.fillMaxSize().statusFade().verticalScroll(rememberScrollState()).statusBarsPadding().padding(bottom = LocalBottomBarHeight.current + 28.dp),
            Arrangement.spacedBy(16.dp),
            Alignment.CenterHorizontally,
        ) {
            Row(Modifier.widthIn(max = widest).fillMaxWidth().padding(start = Theme.gutter, end = 8.dp, top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("보너스", Modifier.weight(1f).semantics { heading() }, style = Type.title)
                if (state.rewards != null) GlyphButton(Glyph.Info, "크레딧 안내", { showsGuide = true })
            }
            Contents(state, visible(works), model::pull) { showsGuide = true }
        }
    }
    state.rewards?.let { if (showsGuide) GuideSheet(it) { showsGuide = false } }
}

private val widest = 1080.dp

@Composable
private fun Contents(state: RewardsState, works: List<FeedItem>, onRetry: () -> Unit, onGuide: () -> Unit) {
    val rewards = state.rewards
    val error = state.error
    val showsWeek = !settings().audience.mayBeUnderFourteen
    when {
        rewards != null -> Wallet(rewards, works, showsWeek, onGuide)
        // 서버가 제도를 켜기 전에는 모두 무료다. 없는 규칙을 미리 말하지 않는다.
        state.isOff -> {
            AllFree(Modifier.widthIn(max = 640.dp))
            Works("지금 볼 만한 작품", works, Modifier.widthIn(max = 640.dp))
            if (showsWeek) WeekPanel(Modifier.widthIn(max = 640.dp))
        }
        error != null -> {
            RetryWhenOnline(error, onRetry)
            FailureView(error, onRetry)
        }
        else -> WalletSkeleton()
    }
}

@Composable
private fun Wallet(rewards: Rewards, works: List<FeedItem>, showsWeek: Boolean, onGuide: () -> Unit) {
    val isMember = hasWallet()
    val isUnconfirmed by LocalStores.current.vip.isUnconfirmed.collectAsStateWithLifecycle()
    val offersVip = (LocalStores.current.rewards.isDemo || rewards.stores?.playStore == true) && !rewards.vip.isActive && !isUnconfirmed
    var showsVip by remember { mutableStateOf(false) }
    val shelf = if (isMember && (rewards.openable > 0 || rewards.vip.isActive)) "지금 열 수 있는 작품" else "크레딧으로 볼 작품"
    if (LocalWindowInfo.current.containerDpSize.width >= 900.dp) {
        Row(Modifier.widthIn(max = widest)) {
            Column(Modifier.weight(1f), Arrangement.spacedBy(16.dp)) {
                WalletPanel(rewards, isMember, { showsVip = true })
                if (isUnconfirmed) Panel { Confirming(Modifier.padding(16.dp)) }
                Banners(rewards.boost, offersVip, onGuide, { showsVip = true })
                Works(shelf, works)
            }
            Column(Modifier.weight(1f), Arrangement.spacedBy(16.dp)) {
                AttendancePanel(rewards)
                MissionPanel(rewards)
                if (showsWeek) WeekPanel()
            }
        }
    } else {
        val column = Modifier.widthIn(max = 640.dp)
        WalletPanel(rewards, isMember, { showsVip = true }, column)
        if (isUnconfirmed) Panel(column) { Confirming(Modifier.padding(16.dp)) }
        Banners(rewards.boost, offersVip, onGuide, { showsVip = true }, column)
        AttendancePanel(rewards, column)
        MissionPanel(rewards, column)
        Works(shelf, works, column)
        if (showsWeek) WeekPanel(column)
    }
    if (showsVip) VipSheet(rewards.vip) { showsVip = false }
    val isDemo = LocalStores.current.rewards.isDemo
    Text(
        if (isDemo) "체험판이에요. 이 휴대폰에서만 쌓이는 연습용 크레딧이에요." else "크레딧은 현금이나 상품으로 바꿀 수 없어요.",
        Modifier.padding(horizontal = Theme.gutter),
        style = Type.caption,
        color = if (isDemo) Theme.vip else Theme.muted,
    )
}

@Composable
private fun Works(title: String, works: List<FeedItem>, modifier: Modifier = Modifier) {
    if (works.isEmpty()) return
    Column(modifier.padding(top = 4.dp), Arrangement.spacedBy(8.dp)) {
        SectionHeader(title)
        Shelf(spacing = 10.dp) { items(works, { it.id }) { WorkTile(it, "bonus", Modifier.width(158.dp)) } }
    }
}

@Composable
private fun WalletSkeleton() {
    Column(Modifier.widthIn(max = 640.dp).padding(horizontal = Theme.gutter).loadingLabel(), Arrangement.spacedBy(16.dp)) {
        Skeleton(Modifier.fillMaxWidth().height(196.dp), 18.dp)
        Skeleton(Modifier.fillMaxWidth().height(232.dp), 18.dp)
    }
}
