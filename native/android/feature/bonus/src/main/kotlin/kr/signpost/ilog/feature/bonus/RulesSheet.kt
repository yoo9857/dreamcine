package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular

/** 화면에 늘어놓으면 읽히지 않는 규칙. 궁금한 사람이 열어 본다. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun RulesSheet(onDismiss: () -> Unit) {
    ModalBottomSheet(onDismiss, shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp), containerColor = Theme.elevated) {
        Column(Modifier.verticalScroll(rememberScrollState()).navigationBarsPadding().padding(horizontal = Theme.gutter).padding(bottom = 20.dp), Arrangement.spacedBy(10.dp)) {
            Text("점수와 등급 규칙", Modifier.semantics { heading() }, style = Type.title3)
            Text("점수는 아래 일곱 가지를 더한 값이에요. 항목마다 최대 점수가 있어 한 가지만으로는 다이아몬드에 오를 수 없어요.", style = Type.footnote, color = Theme.secondary)
            Column(Modifier.padding(top = 4.dp)) {
                TierPolicy.Activity.entries.forEach { activity ->
                    Row(Modifier.padding(vertical = 9.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                        ActivityGlyph(activity)
                        Text(activity.title, Modifier.weight(1f), style = Type.subheadline)
                        Text("${activity.unit} ${activity.weight}점", style = Type.footnote.semibold.tabular)
                        Text("최대 ${numbers.format(activity.mostPoints)}점", Modifier.padding(start = 4.dp), style = Type.caption.tabular, color = Theme.muted)
                    }
                    Divider()
                }
            }
            Text("등급은 정기 평가 때 바뀌고, 활동이 줄면 내려갈 수도 있어요. 올리기와 시리즈 혜택은 크리에이터부터 쓸 수 있어요. 걸리는 날은 지금 고른 계획으로 셈한 어림값이에요.", style = Type.footnote, color = Theme.muted)
        }
    }
}
