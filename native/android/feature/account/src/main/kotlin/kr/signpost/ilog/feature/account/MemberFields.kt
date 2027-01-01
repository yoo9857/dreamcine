package kr.signpost.ilog.feature.account

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.model.BirthDate
import kr.signpost.ilog.core.model.HandleSuggestion
import kr.signpost.ilog.designsystem.CheckedGlyph
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.shared.rememberWebOpener

/** 이메일 가입과 Google 가입이 함께 쓰는 칸. 웹과 같은 것만 묻는다. */
@Composable
internal fun MemberFields(draft: MemberDraft, wrong: Set<String>) {
    val focus = LocalFocusManager.current
    LaunchedEffect(draft.wantedHandle) { draft.lookUpHandle() }
    // 숫자 자판에는 완료 키가 없는 것이 있다. 다 적으면 내려서 아래의 동의 칸이 보이게 한다.
    LaunchedEffect(draft.isBirthDateDone) { if (draft.isBirthDateDone) focus.clearFocus() }
    Column(verticalArrangement = Arrangement.spacedBy(22.dp)) {
        InputField(
            "이름",
            draft.displayName,
            hint = "작품과 댓글에 보이는 이름",
            error = "이름을 확인해 주세요.".takeIf { "displayName" in wrong },
            autofill = ContentType.PersonFullName,
            clean = only(40),
        )
        Handle(draft, isTaken = draft.isChosenHandleTaken || "handle" in wrong)
        InputField(
            "생년월일",
            draft.birthDate,
            hint = "8자리 숫자. 관람 연령을 확인할 때만 써요.",
            error = "생년월일 8자리를 확인해 주세요.".takeIf { draft.isBirthDateWrong || "birthDate" in wrong },
            prompt = "19950615",
            keyboard = KeyboardType.Number,
            action = ImeAction.Done,
            clean = only(BirthDate.LENGTH) { text -> text.filter { it in '0'..'9' } },
        ) { focus.clearFocus() }
        Consents(draft)
    }
}

@Composable
private fun Handle(draft: MemberDraft, isTaken: Boolean) {
    val own = draft.ownHandle
    if (own != null) {
        InputField(
            "아이디",
            own,
            hint = "영문 소문자, 숫자, 밑줄로 3~20자. 가입한 뒤에는 바꿀 수 없어요.",
            error = "이미 쓰고 있거나 쓸 수 없는 아이디예요.".takeIf { isTaken },
            prefix = "@",
            autofill = ContentType.NewUsername,
            clean = only(HandleSuggestion.MAX_LENGTH) { it.toString().lowercase().filterNot(Char::isWhitespace) },
        )
        return
    }
    val shown = when {
        draft.name.isEmpty() -> "이름을 적으면 만들어져요"
        draft.shownHandle.isEmpty() -> "가입할 때 만들어 드려요"
        else -> "@${draft.shownHandle}"
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
            Text("아이디", style = Type.footnote.semibold, color = Theme.secondary)
            Text(shown, style = Type.body, color = if (draft.name.isEmpty()) Theme.muted else Theme.text)
        }
        if (draft.name.isNotEmpty()) TextLink("바꾸기", draft::editHandle)
    }
}

@Composable
private fun Consents(draft: MemberDraft) {
    val openWeb = rememberWebOpener()
    Column {
        Consent("이용약관과 개인정보 처리방침에 동의해요", "필수", draft.acceptsTerms) { draft.acceptsTerms = it }
        Row(Modifier.padding(start = 32.dp), Arrangement.spacedBy(16.dp)) {
            TextLink("이용약관", { openWeb(Links.TERMS) })
            TextLink("개인정보 처리방침", { openWeb(Links.PRIVACY) })
        }
        Consent("소식을 메일로 받을게요", "선택", draft.acceptsMarketing) { draft.acceptsMarketing = it }
    }
}

@Composable
private fun Consent(text: String, kind: String, isOn: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().toggleable(isOn, role = Role.Checkbox, onValueChange = onChange).heightIn(min = 52.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        if (isOn) CheckedGlyph(Glyph.Circle, 22.dp, Theme.brandBright) else GlyphIcon(Glyph.Circle, size = 22.dp, tint = Theme.muted)
        Text(text, Modifier.weight(1f), style = Type.subheadline)
        Text(kind, style = Type.footnote, color = Theme.muted)
    }
}
