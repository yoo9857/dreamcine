package kr.signpost.ilog.core.network

import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import kr.signpost.ilog.core.model.AuthRedirect
import kr.signpost.ilog.core.model.CsrfToken
import kr.signpost.ilog.core.model.FreeHandle
import kr.signpost.ilog.core.model.Me
import kr.signpost.ilog.core.model.MemberProfile
import kr.signpost.ilog.core.model.SignupReply
import kr.signpost.ilog.core.model.SocialProviders
import kr.signpost.ilog.core.model.SocialReply

/** 가입, 로그인, 계정. 로그인은 웹과 같은 세션 쿠키로 한다. */
object AccountEndpoints {
    val me = Endpoint(listOf("me"), Me.serializer())

    /** 서버가 켜 둔 소셜 로그인과, 토큰을 달라고 할 때 적는 값. */
    val socialProviders = Endpoint(listOf("auth", "social"), SocialProviders.serializer())

    val csrf = Endpoint(listOf("auth", "csrf"), CsrfToken.serializer())

    /** Auth.js 는 이 헤더가 있어야 302 대신 JSON 으로 답한다. */
    private val asJson = mapOf("X-Auth-Return-Redirect" to "1")

    fun signIn(email: String, password: String, csrf: String) = Endpoint(
        listOf("auth", "callback", "credentials"),
        AuthRedirect.serializer(),
        HttpMethod.Post,
        form = mapOf("email" to email, "password" to password, "csrfToken" to csrf),
        headers = asJson,
    )

    fun signOut(csrf: String) =
        Endpoint(listOf("auth", "signout"), AuthRedirect.serializer(), HttpMethod.Post, form = mapOf("csrfToken" to csrf), headers = asJson)

    /** 처음 온 사람이면 `PROFILE_REQUIRED` 가 온다. [profile] 을 담아 같은 토큰으로 한 번 더 보낸다. */
    fun googleSignIn(identityToken: String, nonce: String, profile: MemberProfile?) = Endpoint(
        listOf("auth", "google"),
        SocialReply.serializer(),
        HttpMethod.Post,
        body = buildJsonObject {
            put("identityToken", identityToken)
            put("nonce", nonce)
            if (profile != null) put("profile", HttpApi.json.encodeToJsonElement(MemberProfile.serializer(), profile))
        },
    )

    fun signUp(email: String, password: String, profile: MemberProfile) = Endpoint(
        listOf("auth", "signup"),
        SignupReply.serializer(),
        HttpMethod.Post,
        body = buildJsonObject {
            put("email", email)
            put("password", password)
            HttpApi.json.encodeToJsonElement(MemberProfile.serializer(), profile).jsonObject.forEach(::put)
        },
    )

    fun freeHandle(wanted: String) = Endpoint(listOf("auth", "handle"), FreeHandle.serializer(), query = listOf("wanted" to wanted))

    /** 계정이 있는지는 알려 주지 않는다. (07_AUTH_SECURITY §11) */
    fun forgotPassword(email: String) = mail(listOf("auth", "password", "forgot"), email)

    fun resendVerification(email: String) = mail(listOf("auth", "verification", "resend"), email)

    private fun mail(path: List<String>, email: String) = Endpoint<Unit>(path, null, HttpMethod.Post, body = buildJsonObject { put("email", email) })

    fun deleteAccount(handle: String, password: String?, reason: String?) = Endpoint<Unit>(
        listOf("account"),
        null,
        HttpMethod.Delete,
        body = buildJsonObject {
            put("confirmation", handle)
            if (password != null) put("password", password)
            if (reason != null) put("reason", reason)
        },
    )
}
