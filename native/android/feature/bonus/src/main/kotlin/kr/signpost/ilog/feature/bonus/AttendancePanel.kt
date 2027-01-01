package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.rememberCreditGate

/** 이레를 이어 오면 커지는 출석 크레딧. */
@Composable
internal fun AttendancePanel(rewards: Rewards, modifier: Modifier = Modifier) {
    val store = LocalStores.current.rewards
    val router = LocalRouter.current
    val gate = rememberCreditGate()
    val haptic = LocalHapticFeedback.current
    val context = LocalContext.current
    var isClaiming by remember { mutableStateOf(false) }
    val attendance = rewards.attendance
    val days = attendance.points.size
    Panel(modifier) {
        Row(Modifier.padding(start = 16.dp, end = 12.dp, top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f), Arrangement.spacedBy(1.dp)) {
                PanelTitle(if (attendance.streakDay > 0) "출석 ${attendance.streakDay}일째" else "출석하고 받기")
                Text(if (attendance.claimedToday) "내일 오면 ${rewards.worth(attendance.next, daysAhead = 1)} 크레딧" else "${days}일째에는 ${rewards.worth(attendance.points.lastOrNull() ?: 0, maxOf(0, days - 1 - attendance.streakDay))} 크레딧", style = Type.footnote.tabular, color = Theme.muted)
            }
            Pill(if (attendance.claimedToday) "받았어요" else "${rewards.worth(attendance.next)} 받기", isPrimary = !attendance.claimedToday, enabled = !attendance.claimedToday && !isClaiming) {
                gate {
                    isClaiming = true
                    try {
                        val points = store.claimAttendance()
                        if (points > 0) {
                            haptic.performHapticFeedback(HapticFeedbackType.Confirm)
                            router.say("출석하고 $points 크레딧을 받았어요.")
                            context.postponeReminder()
                        }
                    } finally {
                        isClaiming = false
                    }
                }
            }
        }
        LimitedFontScale { Week(rewards) }
    }
}

/** 이레가 한 줄로 이어지는 출석판. 오늘 칸에 테두리가 있고, 이은 만큼 줄이 채워진다. */
@Composable
private fun Week(rewards: Rewards) {
    val attendance = rewards.attendance
    val days = attendance.points.size
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 14.dp).drawBehind {
            val step = size.width / days
            val y = 16.dp.toPx()
            drawLine(Theme.veil(0.09f), Offset(step / 2, y), Offset(size.width - step / 2, y), 2.dp.toPx())
            if (attendance.streakDay > 1) drawLine(Theme.brand, Offset(step / 2, y), Offset(step * (attendance.streakDay - 0.5f), y), 2.dp.toPx(), StrokeCap.Round)
        },
    ) {
        attendance.points.forEachIndexed { index, base ->
            // 신규 보너스가 그날까지 이어지면 두 배로 적는다. 이미 받은 날은 표시만 남는다.
            val points = rewards.worth(base, maxOf(0, index - attendance.streakDay + if (attendance.claimedToday) 1 else 0))
            val isDone = index < attendance.streakDay
            val isToday = index == attendance.streakDay && !attendance.claimedToday
            val isLast = index == days - 1
            Column(
                Modifier.weight(1f).clearAndSetSemantics { contentDescription = "${index + 1}일째 $points 크레딧" + if (isDone) ", 받음" else if (isToday) ", 오늘 받을 수 있음" else "" },
                Arrangement.spacedBy(5.dp),
                Alignment.CenterHorizontally,
            ) {
                val back = if (isDone) Theme.brand else if (isLast) Theme.vip else Theme.overlay
                Box(Modifier.size(32.dp).background(back, CircleShape).then(if (isToday) Modifier.border(1.5.dp, Theme.brandBright, CircleShape) else Modifier), Alignment.Center) {
                    if (isDone) {
                        GlyphIcon(Glyph.Check, size = 15.dp, tint = Color.White)
                    } else {
                        Text("$points", style = Type.caption.bold.tabular, color = if (isLast) Theme.background else if (isToday) Theme.text else Theme.muted)
                    }
                }
                Text(if (isToday) "오늘" else "${index + 1}일", style = if (isToday) Type.caption2.bold else Type.caption2, color = if (isToday) Theme.text else Theme.muted)
            }
        }
    }
}
