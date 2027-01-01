package kr.signpost.ilog.feature.account

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.viewmodel.compose.rememberViewModelStoreOwner
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.signedInHandle

/** 로그인과 가입. 화면 전체에서 이어지고, 끝나면 하려던 자리로 돌아간다. */
@Composable
fun AccountFlow(onClose: () -> Unit) {
    val model = hiltViewModel<AccountViewModel>(rememberViewModelStoreOwner())
    val router = LocalRouter.current
    val session = LocalStores.current.session
    val focus = LocalFocusManager.current
    val handle = signedInHandle()
    // 닫히는 동안 화면이 바뀌지 않게, 들어온 때의 상태를 기억한다.
    val wasGuest = remember { handle == null }
    LaunchedEffect(handle) {
        if (handle == null || !wasGuest) return@LaunchedEffect
        router.say("${session.me.value?.displayName ?: handle}님, 반가워요.")
        onClose()
    }

    // 가입하면 무엇을 받는지 말해 주려고, 보너스 화면을 거치지 않은 손님은 규칙을 한 번 묻는다.
    val rewards = LocalStores.current.rewards
    LaunchedEffect(Unit) { if (rewards.state.value.rewards == null) rewards.refresh() }

    fun back() {
        focus.clearFocus()
        if (!model.back()) onClose()
    }
    BackHandler { back() }
    // 뒤의 화면으로 손길이 새지 않게 한다.
    Box(Modifier.fillMaxSize().background(Theme.background).pointerInput(Unit) {}) {
        AnimatedContent(model.page, transitionSpec = { fadeIn() + slideInHorizontally { it / 5 } togetherWith fadeOut() }, label = "account") { page ->
            when (page) {
                Page.Start -> StartPage(model, onClose)
                Page.SignIn -> SignInPage(model, ::back)
                Page.SignUp -> SignUpPage(model, ::back)
                Page.Verify -> VerifyPage(model, onClose)
                Page.GoogleProfile -> GoogleProfilePage(model, ::back)
                Page.Forgot, Page.Resend -> MailRequestPage(model, isForgot = page == Page.Forgot, ::back)
                Page.MailSent -> FormPage("", ::back) {
                    // 계정이 있는지는 알려주지 않는다. (07_AUTH_SECURITY §11)
                    PromptView(Glyph.Mail, "메일을 확인해 주세요", "가입된 주소라면 곧 메일이 도착해요. 안 보이면 스팸함도 확인해 주세요.", action = "로그인으로 돌아가기") {
                        model.open(Page.Start)
                        model.open(Page.SignIn)
                    }
                }
            }
        }
    }
}

/** 적는 화면의 틀. 자판이 올라와도 [action] 은 그 위에 남는다. */
@Composable
internal fun FormPage(title: String, onBack: () -> Unit, action: (@Composable () -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().imePadding(), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) { GlyphButton(Glyph.ChevronLeft, "뒤로", onBack, size = 24.dp) }
        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).widthIn(max = 520.dp).fillMaxWidth().padding(horizontal = 24.dp).padding(top = 6.dp, bottom = 24.dp),
            Arrangement.spacedBy(22.dp),
        ) {
            if (title.isNotEmpty()) Text(title, Modifier.semantics { heading() }, style = Type.title)
            content()
        }
        if (action != null) Box(Modifier.widthIn(max = 520.dp).fillMaxWidth().padding(horizontal = 24.dp, vertical = 12.dp)) { action() }
    }
}
