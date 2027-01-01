package kr.signpost.ilog.core.model

import kotlin.time.Instant
import kotlinx.serialization.Serializable

/** 로그인한 사람 자신. 다른 사람에게 보이는 모습은 [PublicUser] 다. */
@Serializable
data class Me(
    val id: String,
    val handle: String,
    val email: String,
    val displayName: String,
    val bio: String? = null,
    val avatarUrl: String? = null,
    /** 비밀번호 없이 만든 계정은 삭제할 때 비밀번호를 묻지 않는다. */
    val hasPassword: Boolean = true,
    val createdAt: Instant,
) {
    fun asPublic(isVip: Boolean) = PublicUser(handle = handle, displayName = displayName, avatarUrl = avatarUrl, isVip = isVip)
}

/** 가입 화면이 묻는 것의 전부. 이메일 가입과 Google 가입이 함께 쓴다. */
@Serializable
data class MemberProfile(
    val handle: String,
    val displayName: String,
    /** yyyy-MM-dd */
    val birthDate: String,
    val acceptTerms: Boolean,
    val marketingConsent: Boolean,
)

@Serializable
data class SignupReply(val handle: String, val verificationEmailSent: Boolean)

/** 지금 가입에 쓸 수 있는 아이디. 원한 것이 이미 있으면 서버가 숫자를 붙여 준다. */
@Serializable
data class FreeHandle(val handle: String, val available: Boolean)

/** 서버가 켜 둔 소셜 로그인. 앱은 여기에 있는 단추만 그린다. */
@Serializable
data class SocialProviders(val providers: List<String>, val google: Google? = null) {
    @Serializable
    data class Google(val clientId: String? = null)

    val googleClientId get() = google?.clientId?.takeIf { "google" in providers }
}

@Serializable
data class SocialReply(val status: Status, val email: String? = null) {
    @Serializable(Status.Serializer::class)
    enum class Status(override val wire: String) : Wire {
        SignedIn("SIGNED_IN"),
        ProfileRequired("PROFILE_REQUIRED"),
        Unknown(""),
        ;

        internal object Serializer : OpenEnumSerializer<Status>(entries, Unknown)
    }
}

@Serializable
data class CsrfToken(val csrfToken: String)

/** Auth.js 의 답. 실패도 200 으로 오고 주소에 `error` 가 붙는다. */
@Serializable
data class AuthRedirect(val url: String? = null) {
    val isFailure get() = url?.substringAfter('?', "").orEmpty().split('&').any { it.startsWith("error=") }
}
