package kr.signpost.ilog.feature.account

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type

@Composable
private fun EmailField(model: AccountViewModel, title: String = "이메일", error: String? = null, action: ImeAction = ImeAction.Next, onDone: () -> Unit = {}) {
    InputField(title, model.email, error = error, autofill = ContentType.EmailAddress, keyboard = KeyboardType.Email, action = action, onDone = onDone)
}

@Composable
internal fun SignInPage(model: AccountViewModel, onBack: () -> Unit) {
    val canGo = model.isEmailValid && model.password.text.isNotEmpty()

    fun go() {
        if (canGo) model.signIn()
    }
    FormPage("이메일로 로그인", onBack, { PrimaryButton("로그인", ::go, Modifier.fillMaxWidth(), enabled = canGo, isBusy = model.isBusy) }) {
        EmailField(model)
        InputField("비밀번호", model.password, autofill = ContentType.Password, keyboard = KeyboardType.Password, action = ImeAction.Done, isSecret = true, onDone = ::go)
        Message(model.message)
        Column {
            TextLink("비밀번호를 잊었어요", { model.open(Page.Forgot) })
            TextLink("인증 메일을 못 받았어요", { model.open(Page.Resend) })
        }
    }
}

/** 한 화면에서 끝나는 가입. */
@Composable
internal fun SignUpPage(model: AccountViewModel, onBack: () -> Unit) {
    FormPage("이메일로 가입", onBack, { PrimaryButton("가입하기", model::signUp, Modifier.fillMaxWidth(), enabled = model.canSignUp, isBusy = model.isBusy) }) {
        EmailField(model, error = if ("email" in model.wrong) "이미 가입했거나 쓸 수 없는 이메일이에요." else null)
        InputField(
            "비밀번호",
            model.password,
            hint = if (model.isPasswordLong) "좋아요" else "${AccountViewModel.PASSWORD_MIN}자 이상 (지금 ${model.password.text.length}자)",
            error = "비밀번호를 확인해 주세요.".takeIf { "password" in model.wrong },
            autofill = ContentType.NewPassword,
            keyboard = KeyboardType.Password,
            isSecret = true,
        )
        MemberFields(model.draft, model.wrong)
        Message(model.message)
    }
}

/** Google 로 처음 온 사람이 한 화면에서 마치는 가입. 비밀번호와 메일 인증이 필요 없다. */
@Composable
internal fun GoogleProfilePage(model: AccountViewModel, onBack: () -> Unit) {
    FormPage("거의 다 됐어요", onBack, { PrimaryButton("가입하고 시작하기", model::finishGoogle, Modifier.fillMaxWidth(), enabled = model.draft.isReady, isBusy = model.isBusy) }) {
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalAlignment = Alignment.CenterVertically) {
            Image(painterResource(DesignR.drawable.google_g), null, Modifier.size(16.dp))
            Text(model.newcomer?.email.orEmpty(), style = Type.subheadline, color = Theme.secondary)
        }
        MemberFields(model.draft, model.wrong)
        Message(model.message)
    }
}

/** 메일 확인을 기다리는 화면. 확인하고 앱으로 돌아오면 다시 로그인하지 않아도 들어간다. */
@Composable
internal fun VerifyPage(model: AccountViewModel, onClose: () -> Unit) {
    // 메일 앱에 다녀온 뒤에 한 번만 스스로 확인한다. 로그인 시도 횟수에는 제한이 있다.
    var hasLeft by remember { mutableStateOf(false) }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { hasLeft = true }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (hasLeft) model.enterAfterMail(isAsked = false)
        hasLeft = false
    }
    FormPage("", onClose, { PrimaryButton("메일에서 확인했어요", { model.enterAfterMail(isAsked = true) }, Modifier.fillMaxWidth(), isBusy = model.isBusy) }) {
        Column(Modifier.fillMaxWidth().padding(top = 40.dp), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) {
            Box(Modifier.size(76.dp).background(Theme.brand.copy(alpha = 0.16f), CircleShape), Alignment.Center) { GlyphIcon(Glyph.Mail, size = 32.dp, tint = Theme.brandBright) }
            Text(if (model.isMailSent) "메일을 확인해 주세요" else "확인 메일을 보내지 못했어요", Modifier.semantics { heading() }, style = Type.title2, textAlign = TextAlign.Center)
            Text(
                if (model.isMailSent) "${model.address}로 보낸 메일에서 ‘이메일 인증하기’를 누르고 돌아오면 바로 시작돼요. 안 보이면 스팸함도 봐 주세요." else "계정은 만들어졌어요. 메일을 다시 받으면 이어서 할 수 있어요.",
                style = Type.body,
                color = Theme.secondary,
                textAlign = TextAlign.Center,
            )
            TextLink("메일 다시 받기", model::resend)
            Message(model.message)
        }
    }
}

@Composable
internal fun MailRequestPage(model: AccountViewModel, isForgot: Boolean, onBack: () -> Unit) {
    fun go() {
        if (model.isEmailValid) model.requestMail()
    }
    FormPage(if (isForgot) "비밀번호 찾기" else "인증 메일 다시 받기", onBack, { PrimaryButton("메일 받기", ::go, Modifier.fillMaxWidth(), enabled = model.isEmailValid, isBusy = model.isBusy) }) {
        Text(if (isForgot) "가입한 이메일로 비밀번호를 바꿀 수 있는 링크를 보내 드려요." else "가입한 이메일로 인증 링크를 다시 보내 드려요.", style = Type.body, color = Theme.secondary)
        EmailField(model, "가입한 이메일", action = ImeAction.Done, onDone = ::go)
        Message(model.message)
    }
}
