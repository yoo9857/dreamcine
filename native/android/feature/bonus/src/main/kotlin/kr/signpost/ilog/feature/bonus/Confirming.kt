package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.semibold

/** 돈은 나갔는데 확인이 늦어질 때. 다시 결제할까 봐 걱정하지 않게, 무슨 일이고 무엇을 하면 되는지 말한다. */
@Composable
internal fun Confirming(modifier: Modifier = Modifier) {
    Row(modifier.semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }, Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
        CircularProgressIndicator(Modifier.padding(4.dp).size(22.dp), color = Theme.vip, strokeWidth = 2.5.dp)
        Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
            Text("결제를 확인하고 있어요", style = Type.subheadline.semibold)
            Text("다시 결제하지 않아도 돼요. 확인되면 VIP가 저절로 켜져요.", style = Type.footnote, color = Theme.secondary)
        }
    }
}
