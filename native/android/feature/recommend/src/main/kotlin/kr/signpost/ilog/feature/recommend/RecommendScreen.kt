package kr.signpost.ilog.feature.recommend

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.model.TasteProfile
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.Spinner
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.RetryWhenOnline
import kr.signpost.ilog.shared.TasteSurvey
import kr.signpost.ilog.shared.settings
import kr.signpost.ilog.shared.signedInHandle

@Composable
fun RecommendScreen() {
    val taste = settings().taste
    var mode by rememberSaveable { mutableStateOf(Mode.ForYou) }
    val router = LocalRouter.current
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        when {
            taste == null -> TasteSurvey()
            mode == Mode.Following && signedInHandle() == null -> PromptView(
                Glyph.People,
                "팔로잉 작품만 모아 보세요",
                "로그인하고 크리에이터를 팔로우하면 여기서 이어 볼 수 있어요.",
                Modifier.align(Alignment.Center),
                "로그인",
            ) { router.sheet = Sheet.SignIn }
            else -> Reels(mode, taste)
        }
        if (taste != null) ModePicker(mode, { mode = it }, Modifier.align(Alignment.TopCenter).statusBarsPadding())
    }
}

/** 취향이 바뀌면 순서를 처음부터 다시 정한다. */
@Composable
private fun Reels(mode: Mode, taste: TasteProfile) {
    val model = hiltViewModel<RecommendViewModel, RecommendViewModel.Factory>(key = "$mode-${taste.hashCode()}") { it.create(mode) }
    val state by model.state.collectAsStateWithLifecycle()
    val pager = rememberPagerState { state.entries.size }
    LifecycleResumeEffect(model) {
        model.setVisible(true)
        onPauseOrDispose { model.setVisible(false) }
    }
    val settled = state.entries.getOrNull(pager.settledPage)?.id
    val haptic = LocalHapticFeedback.current
    var last by remember { mutableStateOf(settled) }
    LaunchedEffect(settled) {
        settled?.let(model::focus)
        if (last != null && last != settled) haptic.performHapticFeedback(HapticFeedbackType.SegmentTick)
        last = settled
    }
    if (state.entries.isEmpty()) {
        ReelsStatus(mode, model)
    } else {
        VerticalPager(pager, Modifier.fillMaxSize(), beyondViewportPageCount = 1, key = { state.entries[it].id }) { page ->
            ReelPage(state.entries[page], state, model)
        }
    }
}

@Composable
private fun ReelsStatus(mode: Mode, model: RecommendViewModel) {
    val list by model.list.state.collectAsStateWithLifecycle()
    Box(Modifier.fillMaxSize(), Alignment.Center) {
        when (val phase = list.phase) {
            is Phase.Failed -> {
                RetryWhenOnline(phase.error, model::reload)
                FailureView(phase.error, model::reload)
            }
            Phase.Loaded -> if (mode == Mode.Following) {
                PromptView(Glyph.Film, "아직 팔로우한 작품이 없어요", "추천에서 마음에 드는 크리에이터를 팔로우해 보세요.")
            } else {
                PromptView(Glyph.Film, "아직 작품이 없어요", "새 작품이 올라오면 바로 볼 수 있어요.")
            }
            else -> Spinner()
        }
    }
}

@Composable
private fun ModePicker(mode: Mode, onSelect: (Mode) -> Unit, modifier: Modifier) = LimitedFontScale {
    Row(modifier.heightIn(min = 52.dp), Arrangement.spacedBy(22.dp)) {
        Mode.entries.forEach { option ->
            val isSelected = option == mode
            Column(
                Modifier.semantics(mergeDescendants = true) { selected = isSelected }.pressable(role = Role.Tab) { onSelect(option) }.padding(vertical = 11.dp),
                Arrangement.spacedBy(3.dp),
                Alignment.CenterHorizontally,
            ) {
                Text(option.label, style = if (isSelected) Type.title3.bold else Type.title3.semibold, color = Color.White.copy(alpha = if (isSelected) 1f else 0.55f))
                Box(Modifier.size(22.dp, 3.dp).background(if (isSelected) Color.White else Color.Transparent, CircleShape))
            }
        }
    }
}
