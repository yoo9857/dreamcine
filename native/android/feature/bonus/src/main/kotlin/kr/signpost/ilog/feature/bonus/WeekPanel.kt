package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale
import kr.signpost.ilog.core.data.ActivityDay
import kr.signpost.ilog.core.data.ActivityLog
import kr.signpost.ilog.designsystem.Chip
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.settings

/** 이번 주 내 활동. 기록에 동의한 사람에게만 보이고, 값은 이 기기 밖으로 나가지 않는다. */
@Composable
internal fun WeekPanel(modifier: Modifier = Modifier) {
    val days by LocalStores.current.activity.days.collectAsStateWithLifecycle()
    Panel(modifier) {
        if (settings().recordsActivity) Report(ActivityLog.week(days), ActivityLog.streak(days)) else Invitation()
    }
}

@Composable
private fun Invitation() {
    val router = LocalRouter.current
    Row(Modifier.padding(start = 16.dp, end = 12.dp, top = 12.dp, bottom = 12.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
            PanelTitle("이번 주 내 활동")
            Text("본 시간과 이어서 본 날을 모아 보여 드려요. 기록은 이 휴대폰에만 남아요.", style = Type.caption, color = Theme.muted)
        }
        Chip("기록 켜기", { router.open(Route.ViewingSettings) })
    }
}

@Composable
private fun Report(week: List<Pair<LocalDate, ActivityDay>>, streak: Int) {
    Column(Modifier.padding(16.dp), Arrangement.spacedBy(14.dp)) {
        PanelTitle("이번 주 내 활동")
        Row {
            Fact("${(week.sumOf { it.second.watchSeconds } / 60).toInt()}분", "본 시간", Modifier.weight(1f))
            Fact("${week.sumOf { it.second.completed }}편", "끝까지 본 작품", Modifier.weight(1f))
            Fact("${streak}일", "이어서 본 날", Modifier.weight(1f))
        }
        if (week.any { it.second.watchSeconds > 0 }) Bars(week) else Text("작품을 보면 요일마다 본 시간이 막대로 쌓여요.", style = Type.footnote, color = Theme.muted)
    }
}

@Composable
private fun Bars(week: List<Pair<LocalDate, ActivityDay>>) {
    val most = week.maxOf { it.second.watchSeconds }.coerceAtLeast(60.0)
    Row(Modifier.fillMaxWidth().height(84.dp)) {
        week.forEach { (date, day) ->
            val minutes = (day.watchSeconds / 60).toInt()
            val name = date.dayOfWeek.getDisplayName(TextStyle.FULL, Locale.KOREAN)
            Column(Modifier.weight(1f).clearAndSetSemantics { contentDescription = "$name ${minutes}분" }, Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) {
                Box(Modifier.weight(1f).width(16.dp).background(Theme.veil(0.05f), bar), Alignment.BottomCenter) {
                    if (day.watchSeconds > 0) Box(Modifier.fillMaxWidth().fillMaxHeight((day.watchSeconds / most).toFloat().coerceAtLeast(0.06f)).background(Theme.brandBright, bar))
                }
                Text(name.take(1), style = Type.caption2, color = if (date == week.last().first) Theme.text else Theme.muted)
            }
        }
    }
}

private val bar = RoundedCornerShape(5.dp)

@Composable
private fun Fact(value: String, label: String, modifier: Modifier) {
    Column(modifier.semantics(mergeDescendants = true) {}, Arrangement.spacedBy(1.dp)) {
        Text(value, style = Type.headline.bold.tabular)
        Text(label, style = Type.caption, color = Theme.muted)
    }
}
