package kr.signpost.ilog.feature.bonus

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.model.MemberTier
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.feature.bonus.TierPolicy.Activity
import kr.signpost.ilog.shared.color

private val choices = listSaver<Map<Habit, Int>, Int>({ map -> Habit.entries.map { map[it] ?: it.start } }, { steps -> Habit.entries.zip(steps).toMap() })

/** 점수가 쌓이는 방법을 읽는 자리이자 내 계획을 넣어 보는 자리. 바꾸는 즉시 고른 등급까지 걸리는 날이 바뀐다. */
@Composable
internal fun PlanPanel(tier: MemberTier, modifier: Modifier = Modifier) {
    var choice by rememberSaveable(stateSaver = choices) { mutableStateOf(emptyMap()) }
    var isCreating by rememberSaveable { mutableStateOf(false) }
    val plan = remember(choice) { PointPlan(choice) }
    // 브론즈는 처음부터 받는 등급이라, 그다음 등급을 목표로 보여 준다.
    val goal = if (tier == MemberTier.Bronze) MemberTier.Silver else tier
    Panel(modifier) {
        Answer(goal, plan)
        Row(Modifier.padding(horizontal = 16.dp).padding(bottom = 4.dp), Arrangement.spacedBy(18.dp)) {
            Side("보는 활동", !isCreating) { isCreating = false }
            Side("만드는 활동", isCreating) { isCreating = true }
        }
        Divider()
        Habit.entries.filter { it.isCreating == isCreating }.forEach { habit ->
            val step = choice[habit] ?: habit.start
            HabitRow(habit, step, plan) { choice = choice + (habit to it) }
            Divider(Modifier.padding(start = 48.dp))
        }
        if (isCreating) Hint("내 작품을 올리면 보는 활동의 점수에 함께 더해져요.") else DaysRow()
    }
}

@Composable
private fun Answer(goal: MemberTier, plan: PointPlan) {
    val days = plan.daysTo(TierPolicy.minimumPoints(goal))
    Column(Modifier.fillMaxWidth().padding(16.dp).padding(bottom = 2.dp).semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }, Arrangement.spacedBy(3.dp)) {
        Text("이대로 이어 가면", style = Type.footnote, color = Theme.muted)
        AnimatedContent(goal to days, transitionSpec = { fadeIn() + slideInVertically { it / 3 } togetherWith fadeOut() + slideOutVertically { -it / 3 } }, label = "answer") { (to, left) ->
            val text = buildAnnotatedString {
                withStyle(SpanStyle(to.color)) { append(to.label) }
                append(if (left == null) "까지는 닿기 어려워요" else "까지 약 ${PointPlan.span(left)}")
            }
            Text(text, style = Type.title3.tabular)
        }
        val note = if (days == null) "보는 활동과 만드는 활동을 함께 늘려 보세요." else "하루에 ${amount(plan.perDay)}점씩 쌓여요."
        Text(note, style = Type.footnote.tabular, color = Theme.secondary)
    }
}

@Composable
private fun Side(text: String, isOn: Boolean, onClick: () -> Unit) {
    Column(Modifier.pressable(role = Role.Tab, onClick = onClick).semantics { selected = isOn }.heightIn(min = 44.dp), Arrangement.Center, Alignment.Start) {
        Text(text, style = Type.subheadline.semibold, color = if (isOn) Theme.text else Theme.muted, maxLines = 1)
        Box(Modifier.padding(top = 5.dp).size(18.dp, 2.dp).background(if (isOn) Theme.brandBright else Theme.elevated, CircleShape))
    }
}

@Composable
private fun HabitRow(habit: Habit, step: Int, plan: PointPlan, onChange: (Int) -> Unit) {
    val activity = habit.activity
    Row(Modifier.fillMaxWidth().heightIn(min = 58.dp).padding(start = 16.dp, end = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        ActivityGlyph(activity)
        Column(Modifier.weight(1f).padding(start = 12.dp), Arrangement.spacedBy(2.dp)) {
            Text(activity.title, style = Type.subheadline.semibold, maxLines = 2)
            Rule(activity, plan)
        }
        Stepper(Glyph.Minus, "${activity.title} 줄이기", step > 0) { onChange(step - 1) }
        LimitedFontScale { Text(habit.text(step), Modifier.width(74.dp), style = Type.footnote.semibold.tabular, color = if (step == 0) Theme.muted else Theme.text, textAlign = TextAlign.Center, maxLines = 1) }
        Stepper(Glyph.Plus, "${activity.title} 늘리기", step < habit.steps.lastIndex) { onChange(step + 1) }
    }
}

/** 규칙 한 줄과, 지금 계획에서 이 항목이 하루에 보태는 점수. */
@Composable
private fun Rule(activity: Activity, plan: PointPlan) {
    val gain = plan.perDay(activity)
    val text = buildAnnotatedString {
        append("${activity.unit} ${activity.weight}점")
        if (gain > 0) withStyle(SpanStyle(Theme.brandBright)) { append("  +${amount(gain)}") }
    }
    Text(text, style = Type.caption.tabular, color = Theme.muted, maxLines = 2)
}

@Composable
private fun DaysRow() {
    val days = Activity.Days
    Row(Modifier.fillMaxWidth().heightIn(min = 58.dp).padding(horizontal = 16.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        ActivityGlyph(days)
        Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) {
            Text(days.title, style = Type.subheadline.semibold)
            Text("${days.unit} ${days.weight}점", style = Type.caption.tabular, color = Theme.muted)
        }
        Text("가입하면 저절로", style = Type.footnote, color = Theme.muted)
    }
}

@Composable
private fun Hint(text: String) = Text(text, Modifier.padding(horizontal = 16.dp, vertical = 14.dp), style = Type.caption, color = Theme.muted)

@Composable
private fun Stepper(glyph: Glyph, label: String, isEnabled: Boolean, onClick: () -> Unit) {
    Box(Modifier.pressable(isEnabled, label = label, onClick = onClick).size(44.dp, 48.dp).alpha(if (isEnabled) 1f else 0.35f), Alignment.Center) {
        Box(Modifier.size(28.dp).background(Theme.veil(0.09f), CircleShape), Alignment.Center) { GlyphIcon(glyph, size = 13.dp, description = label) }
    }
}

/** 소수점은 한 자리까지. 딱 떨어지면 붙이지 않는다. */
private fun amount(points: Double): String {
    val tenths = Math.round(points * 10)
    return if (tenths % 10 == 0L) numbers.format(tenths / 10) else "${numbers.format(tenths / 10)}.${tenths % 10}"
}
