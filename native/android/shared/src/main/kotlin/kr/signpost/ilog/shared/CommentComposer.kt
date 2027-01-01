package kr.signpost.ilog.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.maxLengthTrim
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.Spinner
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Sheet

/** 서버가 받는 댓글의 길이. (LIMITS.COMMENT_MAX_LEN) */
private const val LONGEST = 1000

/** 댓글을 적는 자리. 비회원이 누르면 로그인으로 이어진다. */
@Composable
internal fun CommentComposer(model: CommentsViewModel, modifier: Modifier = Modifier) {
    val me by LocalStores.current.session.me.collectAsStateWithLifecycle()
    val router = LocalRouter.current
    val self = me
    if (self == null) {
        Row(
            modifier.fillMaxWidth().pressable { router.sheet = Sheet.SignIn }.heightIn(min = 48.dp).padding(horizontal = Theme.gutter),
            Arrangement.spacedBy(10.dp),
            Alignment.CenterVertically,
        ) {
            Avatar(null, "", 28.dp)
            Text("로그인하고 댓글 남기기", Modifier.weight(1f).background(Theme.veil(0.07f), CircleShape).padding(horizontal = 14.dp, vertical = 9.dp), style = Type.footnote, color = Theme.muted)
        }
        return
    }
    val focus = remember { FocusRequester() }
    LaunchedEffect(model.replyTo) { if (model.replyTo != null) focus.requestFocus() }
    Column(modifier.fillMaxWidth()) {
        model.replyTo?.let { target ->
            Row(Modifier.padding(start = Theme.gutter, end = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("${target.user.displayName}님에게 답글", Modifier.weight(1f), style = Type.caption, color = Theme.secondary, maxLines = 1)
                GlyphButton(Glyph.Close, "답글 그만두기", { model.replyTo = null }, size = 15.dp, tint = Theme.muted)
            }
        }
        Row(Modifier.padding(start = Theme.gutter, end = 12.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            Avatar(self.avatarUrl, self.displayName, 28.dp)
            BasicTextField(
                model.text,
                Modifier.weight(1f).focusRequester(focus).semantics { contentDescription = "댓글 쓰기" },
                inputTransformation = InputTransformation.maxLengthTrim(LONGEST),
                textStyle = Type.subheadline.copy(color = Theme.text),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                lineLimits = TextFieldLineLimits.MultiLine(maxHeightInLines = 5),
                cursorBrush = SolidColor(Theme.brandBright),
                decorator = { field ->
                    Box(Modifier.background(Theme.veil(0.07f), RoundedCornerShape(20.dp)).padding(horizontal = 14.dp, vertical = 9.dp)) {
                        if (model.text.text.isEmpty()) Text("감상을 남겨 보세요", style = Type.subheadline, color = Theme.muted)
                        field()
                    }
                },
            )
            val canSend = model.text.text.isNotBlank() && !model.isSending
            Box(Modifier.pressable(canSend, label = "댓글 올리기") { model.send(router::say) }.heightIn(min = 48.dp).padding(horizontal = 8.dp), Alignment.Center) {
                if (model.isSending) Spinner(size = 20.dp) else Text("올리기", style = Type.subheadline.semibold, color = if (canSend) Theme.brandBright else Theme.muted)
            }
        }
    }
}
