package kr.signpost.ilog.core.data

import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kr.signpost.ilog.core.model.Me
import kr.signpost.ilog.core.model.MemberProfile
import kr.signpost.ilog.core.model.SocialReply
import kr.signpost.ilog.core.network.AccountEndpoints
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.SessionCookies

sealed interface SignInResult {
    data object SignedIn : SignInResult

    /** 서버는 계정이 있는지 새지 않도록 비밀번호 오류, 미인증, 정지를 구분하지 않는다. */
    data object Rejected : SignInResult

    /** Google 로 처음 온 사람. 가입 정보를 받아 같은 신원으로 한 번 더 부른다. */
    data class NeedsProfile(val email: String) : SignInResult
}

/** Google 이 확인해 준 신원. [nonce] 는 우리가 만든 원문이고, 토큰에는 그 해시가 들어 있다. */
class GoogleCredential(val identityToken: String, val nonce: String, val name: String?)

/** 누가 로그인해 있는지에 대한 유일한 답. `null` 은 비회원이다. */
@Singleton
class SessionStore @Inject constructor(
    private val api: Api,
    private val cookies: SessionCookies,
    private val vault: SessionVault,
    @AppScope private val scope: CoroutineScope,
) {
    private val mutableMe = MutableStateFlow<Me?>(null)
    private val mutableHandle = MutableStateFlow<String?>(null)
    private val ready = MutableStateFlow(false)
    private val expired = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    val me: StateFlow<Me?> = mutableMe.asStateFlow()
    val handle: StateFlow<String?> = mutableHandle.asStateFlow()

    /** 저장된 로그인을 읽었는가. 그 전에는 첫 화면을 그리지 않아, 비회원으로 그렸다가 바뀌며 두 번 받는 일이 없다. */
    val isReady: StateFlow<Boolean> = ready.asStateFlow()

    /** 스스로 로그아웃한 것이 아니라 서버가 끊었을 때만 흐른다. */
    val expirations: SharedFlow<Unit> = expired.asSharedFlow()

    init {
        scope.launch(Dispatchers.IO) {
            vault.load()?.let {
                cookies.install(it.token)
                become(it.me)
            }
            ready.value = true
        }
        scope.launch {
            api.sessionExpirations.collect {
                if (me.value == null) return@collect
                end()
                expired.tryEmit(Unit)
            }
        }
    }

    /** 서버 확인은 화면을 띄운 뒤에 한다. 닿지 못해도 로그인은 그대로 둔다. */
    suspend fun refresh() {
        val token = cookies.token ?: return
        try {
            val fresh = api.send(AccountEndpoints.me)
            // 기다리는 사이에 로그아웃했거나 다른 사람으로 바뀌었으면 버린다.
            if (cookies.token == token) adopt(fresh)
        } catch (error: ApiError) {
            Trace.note("session", "프로필 갱신 보류: ${error.javaClass.simpleName}")
        }
    }

    suspend fun signIn(email: String, password: String): SignInResult {
        val csrf = api.send(AccountEndpoints.csrf).csrfToken
        val reply = try {
            api.send(AccountEndpoints.signIn(email, password, csrf))
        } catch (error: ApiError) {
            if (error.isSessionInvalid) return SignInResult.Rejected
            throw error
        }
        if (reply.isFailure || cookies.token == null) return SignInResult.Rejected
        adopt(api.send(AccountEndpoints.me))
        return SignInResult.SignedIn
    }

    suspend fun signIn(google: GoogleCredential, profile: MemberProfile? = null): SignInResult {
        val reply = api.send(AccountEndpoints.googleSignIn(google.identityToken, google.nonce, profile))
        return when (reply.status) {
            SocialReply.Status.ProfileRequired -> SignInResult.NeedsProfile(reply.email.orEmpty())
            SocialReply.Status.SignedIn -> {
                if (cookies.token == null) throw ApiError.Contract("세션 쿠키가 없음")
                adopt(api.send(AccountEndpoints.me))
                SignInResult.SignedIn
            }
            SocialReply.Status.Unknown -> throw ApiError.Contract("모르는 로그인 결과")
        }
    }

    /** 서버에 닿지 못해도 이 기기에서는 반드시 로그아웃된다. */
    suspend fun signOut() {
        try {
            api.send(AccountEndpoints.signOut(api.send(AccountEndpoints.csrf).csrfToken))
        } catch (error: ApiError) {
            Trace.note("session", "서버 로그아웃 실패, 기기에서만 지움: ${error.javaClass.simpleName}")
        } finally {
            end()
        }
    }

    suspend fun deleteAccount(password: String?, reason: String?) {
        val handle = handle.value ?: return
        api.send(AccountEndpoints.deleteAccount(handle, password, reason))
        end()
    }

    private suspend fun adopt(fresh: Me) {
        val token = cookies.token ?: return
        become(fresh)
        withContext(Dispatchers.IO) { vault.save(StoredSession(token, fresh)) }
    }

    private fun end() {
        cookies.clear()
        become(null)
        scope.launch(Dispatchers.IO) { if (cookies.token == null) vault.clear() }
    }

    private fun become(next: Me?) {
        mutableMe.value = next
        mutableHandle.value = next?.handle
    }
}
