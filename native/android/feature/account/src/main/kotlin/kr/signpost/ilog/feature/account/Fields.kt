package kr.signpost.ilog.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicSecureTextField
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.KeyboardActionHandler
import androidx.compose.foundation.text.input.TextFieldDecorator
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.TextObfuscationMode
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold

/** 이름표, 적는 칸, 그 아래의 도움말이나 잘못된 점. 휴대폰에 저장한 이메일과 비밀번호를 채워 넣을 수 있다. */
@Composable
internal fun InputField(
    title: String,
    text: TextFieldState,
    modifier: Modifier = Modifier,
    hint: String? = null,
    error: String? = null,
    prompt: String = "",
    prefix: String? = null,
    autofill: ContentType? = null,
    keyboard: KeyboardType = KeyboardType.Text,
    action: ImeAction = ImeAction.Next,
    isSecret: Boolean = false,
    lines: Int = 1,
    clean: InputTransformation? = null,
    onDone: () -> Unit = {},
) {
    val touch = remember { MutableInteractionSource() }
    val isFocused by touch.collectIsFocusedAsState()
    var isShown by remember { mutableStateOf(!isSecret) }
    val edge = when {
        error != null -> Theme.danger
        isFocused -> Theme.veil(0.45f)
        else -> Theme.veil(0.1f)
    }
    Column(modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
        Text(title, style = Type.footnote.semibold, color = Theme.secondary)
        val field = Modifier.fillMaxWidth().semantics {
            contentDescription = title
            if (autofill != null) contentType = autofill
        }
        val style = Type.body.copy(color = Theme.text)
        val options = KeyboardOptions(KeyboardCapitalization.None, autoCorrectEnabled = keyboard == KeyboardType.Text && prefix == null && !isSecret, keyboard, action)
        // 완료를 누르면 하던 일을 하고, 나머지는 자판이 하던 대로 한다.
        val onKey = KeyboardActionHandler { usual -> if (action == ImeAction.Done) onDone() else usual() }
        val cursor = SolidColor(Theme.brandBright)
        val frame = TextFieldDecorator { inner ->
            Frame(edge, prompt.takeIf { text.text.isEmpty() }, prefix, inner) {
                if (!isSecret) return@Frame
                val label = if (isShown) "숨기기" else "보기"
                Box(Modifier.pressable(label = "비밀번호 $label") { isShown = !isShown }.heightIn(min = 48.dp).padding(horizontal = 12.dp), Alignment.Center) {
                    Text(label, style = Type.footnote.semibold, color = Theme.muted)
                }
            }
        }
        if (isSecret) {
            val mode = if (isShown) TextObfuscationMode.Visible else TextObfuscationMode.RevealLastTyped
            BasicSecureTextField(text, field, textStyle = style, keyboardOptions = options, onKeyboardAction = onKey, interactionSource = touch, cursorBrush = cursor, decorator = frame, textObfuscationMode = mode)
        } else {
            val limits = if (lines == 1) TextFieldLineLimits.SingleLine else TextFieldLineLimits.MultiLine(maxHeightInLines = lines)
            BasicTextField(text, field, inputTransformation = clean, textStyle = style, keyboardOptions = options, onKeyboardAction = onKey, lineLimits = limits, interactionSource = touch, cursorBrush = cursor, decorator = frame)
        }
        val note = error ?: hint
        if (note != null) Text(note, Modifier.semantics { if (error != null) liveRegion = LiveRegionMode.Polite }, style = Type.footnote, color = if (error != null) Theme.danger else Theme.muted)
    }
}

@Composable
private fun Frame(edge: Color, prompt: String?, prefix: String?, inner: @Composable () -> Unit, trailing: @Composable () -> Unit) {
    val shape = RoundedCornerShape(Theme.Radius.medium)
    Row(Modifier.background(Theme.veil(0.06f), shape).border(1.dp, edge, shape).heightIn(min = 52.dp).padding(start = 16.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        if (prefix != null) Text(prefix, style = Type.body, color = Theme.muted)
        Box(Modifier.weight(1f).padding(vertical = 14.dp).padding(end = 12.dp)) {
            if (!prompt.isNullOrEmpty()) Text(prompt, style = Type.body, color = Theme.muted)
            inner()
        }
        trailing()
    }
}

/** 적는 대로 [pick] 이 고른 글자만 남긴다. 붙여 넣은 글도 같은 규칙을 지난다. */
internal fun only(most: Int, pick: (CharSequence) -> CharSequence = { it }) = InputTransformation {
    val next = pick(asCharSequence()).take(most)
    if (!next.contentEquals(asCharSequence())) replace(0, length, next)
}

/** 어느 칸의 문제인지 알 수 없는 실패나 짧은 소식. */
@Composable
internal fun Message(text: String?, modifier: Modifier = Modifier) {
    if (text != null) Text(text, modifier.semantics { liveRegion = LiveRegionMode.Polite }, style = Type.subheadline, color = Theme.danger)
}

/** 글자만 있는 단추. 보이는 크기와 상관없이 48dp 가 닿는다. */
@Composable
internal fun TextLink(text: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Box(modifier.pressable(onClick = onClick).heightIn(min = 48.dp).padding(horizontal = 4.dp), Alignment.Center) {
        Text(text, style = Type.subheadline.semibold, color = Theme.brandBright)
    }
}
