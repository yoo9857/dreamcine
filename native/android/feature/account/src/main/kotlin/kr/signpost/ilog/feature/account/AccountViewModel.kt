package kr.signpost.ilog.feature.account

import android.content.Context
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.GoogleCredential
import kr.signpost.ilog.core.data.SessionStore
import kr.signpost.ilog.core.data.SignInResult
import kr.signpost.ilog.core.network.AccountEndpoints
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.ErrorCode

internal enum class Page { Start, SignIn, SignUp, Verify, GoogleProfile, Forgot, Resend, MailSent }

/** Google 로 처음 온 사람. 신원은 화면이 떠 있는 동안만 들고 있는다. */
internal class Newcomer(val credential: GoogleCredential, val email: String)

/**
 * 가입과 로그인의 흐름 하나. 창을 닫으면 적던 것과 함께 사라진다.
 * 로그인이 끝나는 것은 [SessionStore] 가 알리고, 창은 그것을 보고 닫힌다.
 */
@HiltViewModel
internal class AccountViewModel @Inject constructor(private val api: Api, private val session: SessionStore, private val identity: GoogleIdentity) : ViewModel() {
    private val pages = mutableStateListOf(Page.Start)
    val page get() = pages.last()
    val draft = MemberDraft(api)

    val email = TextFieldState()
    val password = TextFieldState()
    var isBusy by mutableStateOf(false)
        private set

    /** 어느 칸의 문제인지 알 수 없는 실패. */
    var message by mutableStateOf<String?>(null)
        private set

    /** 칸 아래에 놓을 실패. 이름은 서버가 쓰는 칸의 이름이다. */
    var wrong by mutableStateOf<Set<String>>(emptySet())
        private set
    var newcomer by mutableStateOf<Newcomer?>(null)
        private set
    var isMailSent by mutableStateOf(false)
        private set

    /** 서버가 Google 로그인을 켜 두었을 때만 단추를 그린다. */
    var googleClientId by mutableStateOf<String?>(null)
        private set

    val address get() = email.text.trim().toString()
    private val secret get() = password.text.toString()
    val isEmailValid get() = address.matches(emails)
    val isPasswordLong get() = password.text.length >= PASSWORD_MIN
    val canSignUp get() = isEmailValid && isPasswordLong && draft.isReady

    init {
        viewModelScope.launch {
            // 받지 못해도 이메일로는 들어올 수 있다.
            googleClientId = try {
                api.send(AccountEndpoints.socialProviders).googleClientId
            } catch (_: ApiError) {
                null
            }
        }
    }

    fun open(next: Page) {
        clearFailure()
        if (next == Page.Start) pages.removeRange(1, pages.size) else if (page != next) pages.add(next)
    }

    /** 돌아갈 화면이 없으면 `false` 이고, 창을 닫는다. 가입을 마친 뒤에는 가입 화면으로 돌아가지 않는다. */
    fun back(): Boolean {
        clearFailure()
        if (pages.size == 1 || page == Page.Verify) return false
        pages.removeAt(pages.lastIndex)
        return true
    }

    fun google(context: Context) = work {
        val clientId = googleClientId ?: return@work
        val nonce = Nonce.make()
        val token = try {
            identity.ask(context, clientId, Nonce.hash(nonce)) ?: return@work
        } catch (fault: GoogleFault) {
            message = fault.message
            return@work
        }
        val credential = GoogleCredential(token.idToken, nonce, token.name)
        val result = session.signIn(credential)
        if (result is SignInResult.NeedsProfile) {
            newcomer = Newcomer(credential, result.email)
            if (draft.name.isEmpty()) draft.displayName.setTextAndPlaceCursorAtEnd(token.name.orEmpty().take(40))
            open(Page.GoogleProfile)
        }
    }

    fun finishGoogle() = work {
        val credential = newcomer?.credential ?: return@work
        draft.register { session.signIn(credential, it) }
    }

    fun signIn() = work {
        if (session.signIn(address, secret) == SignInResult.Rejected) message = "이메일이나 비밀번호가 맞지 않아요. 가입한 뒤라면 인증 메일도 확인해 주세요."
    }

    fun signUp() = work {
        isMailSent = draft.register { api.send(AccountEndpoints.signUp(address, secret, it)) }.verificationEmailSent
        open(Page.Verify)
    }

    /** 메일을 확인하고 돌아왔다. 스스로 확인할 때([isAsked] 가 거짓)는 아직이어도 말하지 않는다. */
    fun enterAfterMail(isAsked: Boolean) = work(isQuiet = !isAsked) {
        if (session.signIn(address, secret) == SignInResult.Rejected && isAsked) message = "아직 확인 전이에요. 메일 속 버튼을 먼저 눌러 주세요."
    }

    fun resend() = work {
        api.send(AccountEndpoints.resendVerification(address))
        isMailSent = true
        message = "다시 보냈어요."
    }

    fun requestMail() = work {
        api.send(if (page == Page.Forgot) AccountEndpoints.forgotPassword(address) else AccountEndpoints.resendVerification(address))
        open(Page.MailSent)
    }

    fun clearFailure() {
        message = null
        wrong = emptySet()
    }

    /** 하나가 끝나기 전에는 다음 것을 받지 않는다. 두 번 눌러도 두 번 가입하지 않는다. */
    private fun work(isQuiet: Boolean = false, action: suspend () -> Unit) {
        if (isBusy) return
        isBusy = true
        clearFailure()
        viewModelScope.launch {
            try {
                action()
            } catch (error: ApiError) {
                if (!isQuiet) explain(error)
            } finally {
                isBusy = false
            }
        }
    }

    private fun explain(error: ApiError) {
        val fields = (error as? ApiError.Server)?.fault?.fields?.keys.orEmpty().map { it.substringAfterLast('.') }.toSet()
        when (error.code) {
            ErrorCode.UserHandleTaken -> wrong = setOf("handle")
            // 이메일로 가입했는데 Google 이 그 주소의 주인을 보증하지 못하거나, 탈퇴하고 30일이 지나지 않은 때다.
            ErrorCode.UserEmailTaken -> if (page == Page.SignUp) {
                wrong = setOf("email")
            } else {
                newcomer?.let { email.setTextAndPlaceCursorAtEnd(it.email) }
                open(Page.SignIn)
                message = "이미 쓰고 있는 이메일이에요. 이메일로 가입했다면 비밀번호로 로그인하고, 탈퇴했다면 그때 받은 메일로 30일 안에 되돌려 주세요."
            }
            ErrorCode.AuthOauthFailed -> {
                // 화면을 오래 열어 두면 Google 의 확인이 만료된다.
                open(Page.Start)
                message = "Google 확인이 만료됐어요. 다시 한 번 눌러 주세요."
            }
            ErrorCode.Validation -> if (fields.isEmpty()) message = error.userMessage else wrong = fields
            else -> message = error.userMessage
        }
    }

    companion object {
        const val PASSWORD_MIN = 10
        private val emails = Regex("""[^@\s]+@[^@\s]+\.[^@\s]+""")
    }
}
