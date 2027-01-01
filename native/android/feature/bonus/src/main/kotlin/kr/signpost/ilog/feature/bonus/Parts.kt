package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import java.text.NumberFormat
import java.util.Locale
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold

internal val numbers = NumberFormat.getIntegerInstance(Locale.KOREA)

/** 이 화면의 칸. 제목과 내용의 자리가 어디서나 같다. */
@Composable
internal fun Panel(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Column(modifier.padding(horizontal = Theme.gutter).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Theme.elevated)) { content() }
}

@Composable
internal fun PanelTitle(text: String, modifier: Modifier = Modifier) = Text(text, modifier.semantics { heading() }, style = Type.headline)

@Composable
internal fun Divider(modifier: Modifier = Modifier) = Box(modifier.fillMaxWidth().height(1.dp).background(Theme.veil(0.07f)))

@Composable
internal fun ActivityGlyph(activity: TierPolicy.Activity) = GlyphIcon(activity.glyph, size = 20.dp, tint = Theme.secondary)

/** 줄 끝에 놓는 작은 단추. 폭의 아래 한도가 같아 여러 줄이 이어져도 왼쪽 끝이 맞는다. 지금 가장 먼저 할 일 하나만 [isPrimary] 로 붉게 칠한다. */
@Composable
internal fun Pill(text: String, modifier: Modifier = Modifier, isPrimary: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    val back = if (isPrimary) Theme.brand else Theme.veil(0.1f)
    Row(modifier.pressable(enabled, onClick = onClick).padding(vertical = 7.dp).background(back, CircleShape).heightIn(min = 34.dp).widthIn(min = 80.dp).padding(horizontal = 14.dp, vertical = 5.dp), Arrangement.Center, Alignment.CenterVertically) {
        Text(text, style = Type.footnote.semibold, color = if (isPrimary) Color.White else if (enabled) Theme.text else Theme.muted, maxLines = 1)
    }
}

/** 크레딧 동전 그림. 지갑이라는 것을 글자보다 먼저 알린다. */
@Composable
internal fun Coins(modifier: Modifier = Modifier) = Image(painterResource(DesignR.drawable.art_coins), null, modifier.width(104.dp))
