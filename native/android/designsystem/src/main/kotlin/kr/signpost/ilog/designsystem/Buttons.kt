package kr.signpost.ilog.designsystem

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** 화면에서 가장 중요한 행동 하나. */
@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    glyph: Glyph? = null,
    enabled: Boolean = true,
    isBusy: Boolean = false,
) {
    Box(
        modifier
            .alpha(if (enabled) 1f else 0.4f)
            .pressable(enabled && !isBusy, onClick = onClick)
            .background(Theme.brand, CircleShape)
            .defaultMinSize(minHeight = 48.dp)
            .padding(horizontal = 24.dp),
        Alignment.Center,
    ) {
        Row(Modifier.alpha(if (isBusy) 0f else 1f), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
            glyph?.let { GlyphIcon(it, size = 17.dp, tint = Color.White, filled = true) }
            Text(text, style = Type.body.semibold, color = Color.White, maxLines = 1)
        }
        if (isBusy) CircularProgressIndicator(Modifier.size(22.dp), Color.White, 2.5.dp)
    }
}

/** 그다음 행동과 고르는 단추. 고르면 색이 뒤집힌다. */
@Composable
fun Chip(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, isSelected: Boolean = false, glyph: Glyph? = null) {
    val back by animateColorAsState(if (isSelected) Theme.text else Theme.veil(0.1f), label = "chip")
    val front = if (isSelected) Theme.background else Theme.text
    Row(
        modifier
            .semantics { selected = isSelected }
            .pressable(onClick = onClick)
            // 보이는 높이는 36dp, 닿는 자리는 위아래 여백까지 48dp 다.
            .padding(vertical = 6.dp)
            .background(back, CircleShape)
            .defaultMinSize(minHeight = 36.dp)
            .padding(horizontal = 15.dp),
        Arrangement.spacedBy(7.dp, Alignment.CenterHorizontally),
        Alignment.CenterVertically,
    ) {
        glyph?.let { GlyphIcon(it, size = 15.dp, tint = front) }
        Text(text, style = Type.footnote.semibold, color = front, maxLines = 1)
    }
}

@Composable
fun <T> ChipBar(values: List<T>, selection: T, label: (T) -> String, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
    LazyRow(modifier, contentPadding = PaddingValues(horizontal = Theme.gutter), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items(values) { value -> Chip(label(value), { onSelect(value) }, isSelected = value == selection) }
    }
}

/** 그림만 있는 단추. 보이는 크기와 상관없이 손가락이 닿는 자리는 48dp 다. */
@Composable
fun GlyphButton(
    glyph: Glyph,
    description: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 22.dp,
    tint: Color = Theme.text,
    back: Color = Color.Transparent,
    backSize: Dp = 44.dp,
    filled: Boolean = false,
) {
    Box(modifier.defaultMinSize(48.dp, 48.dp).pressable(role = Role.Button, onClick = onClick), Alignment.Center) {
        Box(Modifier.size(backSize).background(back, CircleShape), Alignment.Center) {
            GlyphIcon(glyph, size = size, tint = tint, filled = filled, description = description)
        }
    }
}
