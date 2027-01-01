package kr.signpost.ilog.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.model.Audience
import kr.signpost.ilog.designsystem.CheckedGlyph
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.heavy
import kr.signpost.ilog.designsystem.pressable

/** 하나를 고르는 큰 줄. 관람 연령과 취향 설문이 같은 모양을 쓴다. */
@Composable
fun ChoiceRow(title: String, detail: String, isSelected: Boolean, role: Role, onClick: () -> Unit, modifier: Modifier = Modifier, leading: @Composable RowScope.() -> Unit) {
    val shape = RoundedCornerShape(Theme.Radius.large)
    Row(
        modifier.fillMaxWidth()
            .semantics(mergeDescendants = true) { selected = isSelected }
            .pressable(role = role, onClick = onClick)
            .background(Theme.veil(if (isSelected) 0.13f else 0.06f), shape)
            .border(if (isSelected) 2.dp else 1.dp, if (isSelected) Theme.brandBright else Theme.veil(0.08f), shape)
            .heightIn(min = 76.dp)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        Arrangement.spacedBy(16.dp),
        Alignment.CenterVertically,
    ) {
        leading()
        Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
            Text(title, style = Type.headline)
            Text(detail, style = Type.subheadline, color = Theme.secondary)
        }
        if (isSelected) CheckedGlyph(Glyph.Circle, 25.dp, Theme.brandBright) else GlyphIcon(Glyph.Circle, size = 25.dp, tint = Theme.muted.copy(alpha = 0.6f))
    }
}

/** 관람 연령 고르기. 첫 실행과 설정이 같은 것을 쓴다. */
@Composable
fun AudiencePicker(selection: Audience?, onSelect: (Audience) -> Unit, modifier: Modifier = Modifier) {
    Column(modifier, Arrangement.spacedBy(10.dp)) {
        Audience.entries.forEach { audience ->
            ChoiceRow(audience.ageLabel, audience.ratingLabel, audience == selection, Role.RadioButton, { onSelect(audience) }) {
                Box(Modifier.size(46.dp).background(audience.color, RoundedCornerShape(12.dp)), Alignment.Center) {
                    LimitedFontScale { Text(audience.mark, style = Type.headline.heavy, color = if (audience == Audience.Fifteen) Color.Black else Color.White) }
                }
            }
        }
    }
}

/** 국내 영상물에서 익숙한 등급 색. 전체 초록, 12 파랑, 15 노랑, 19 빨강. */
private val Audience.color
    get() = when (this) {
        Audience.Child -> Color(0xFF1E8E4E)
        Audience.Twelve -> Color(0xFF1F6FD6)
        Audience.Fifteen -> Color(0xFFF2B21B)
        Audience.Adult -> Color(0xFFD3121B)
    }
