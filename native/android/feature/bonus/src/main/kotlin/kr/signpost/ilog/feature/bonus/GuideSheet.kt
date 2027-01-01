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
import androidx.compose.material3.SheetValue
import androidx.compose.material3.Text
import androidx.compose.material3.rememberBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.semibold

/** 크레딧을 어떻게 쓰고 모으는지. 숫자는 모두 서버가 준 값이다. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun GuideSheet(rewards: Rewards, onDismiss: () -> Unit) {
    val sheet = rememberBottomSheetState(SheetValue.Hidden, setOf(SheetValue.Hidden, SheetValue.Expanded))
    ModalBottomSheet(onDismiss, sheetState = sheet, shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp), containerColor = Theme.elevated) {
        Column(Modifier.verticalScroll(rememberScrollState()).navigationBarsPadding().padding(horizontal = Theme.gutter).padding(bottom = 20.dp), Arrangement.spacedBy(16.dp)) {
            Text("크레딧 안내", Modifier.semantics { heading() }, style = Type.title3)
            Line(Glyph.Play, "앞부분은 누구나 봐요", "아직 열지 않은 작품도 앞부분은 그냥 볼 수 있어요. 이어 보려고 할 때 한 편을 열어요.")
            Line(Glyph.Film, "무료 시청을 먼저 써요", "무료 편수가 남아 있으면 그것부터 쓰고, 다 쓴 뒤에 한 편에 ${rewards.episodeCost} 크레딧을 써요.")
            Line(Glyph.Check, "한 번 열면 계속 봐요", "연 작품은 다시 볼 때 크레딧이 들지 않아요.")
            rewards.boost?.let { Line(Glyph.Sparkles, "처음 14일은 ${it.multiplier}배", "새로 온 분은 14일 동안 출석과 시청 보너스를 ${it.multiplier}배로 받아요. 룰렛, 광고, 알림 보너스는 그대로예요.") }
            Line(Glyph.Clock, "매일 모아요", "출석은 ${rewards.attendance.points.joinToString(", ")} 순서로 쌓이고, 하루를 빠지면 첫날부터 다시 시작해요. 시청, 룰렛, 광고로도 모을 수 있고, 하루는 한국 시간 0시에 바뀌어요.")
            Text("크레딧은 현금이나 상품으로 바꿀 수 없어요.", style = Type.footnote, color = Theme.muted)
        }
    }
}

/** 그림, 제목, 설명 한 줄. 안내 창들이 함께 쓴다. */
@Composable
internal fun Line(glyph: Glyph, title: String, text: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(13.dp)) {
        GlyphIcon(glyph, Modifier.padding(top = 1.dp), size = 20.dp, tint = Theme.secondary)
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = Type.subheadline.semibold)
            Text(text, style = Type.footnote, color = Theme.secondary)
        }
    }
}
