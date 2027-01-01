package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.model.MemberTier
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlassButton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.shared.color

/** 작품을 올리는 사람의 활동 점수와 등급. 시청자의 크레딧과는 다른 것이라 프로필에서 따로 연다. */
@Composable
fun CreatorTierScreen() {
    val router = LocalRouter.current
    val tiers = rememberPagerState(MemberTier.Silver.ordinal) { MemberTier.entries.size }
    val tier = MemberTier.entries[tiers.targetPage]
    val tint by animateColorAsState(tier.color, tween(450), label = "tint")
    var showsRules by remember { mutableStateOf(false) }
    FloatingBarScreen(
        router::back,
        Modifier.background(Theme.fade(0f to tint.copy(alpha = 0.13f), 0.42f to Theme.background)),
        title = "크리에이터 등급",
        actions = { haze -> GlassButton(Glyph.Info, "점수와 등급 규칙", haze, { showsRules = true }) },
    ) {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding().navigationBarsPadding().padding(top = floatingBarHeight + 14.dp, bottom = 28.dp),
            Arrangement.spacedBy(22.dp),
            Alignment.CenterHorizontally,
        ) {
            val column = Modifier.widthIn(max = 640.dp)
            TierSection(tiers, column)
            PlanPanel(tier, column)
        }
    }
    if (showsRules) RulesSheet { showsRules = false }
}
