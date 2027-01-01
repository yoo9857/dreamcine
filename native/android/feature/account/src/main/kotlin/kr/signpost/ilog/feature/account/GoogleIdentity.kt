package kr.signpost.ilog.feature.account

import android.content.Context
import android.util.Base64
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.ClearCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import java.security.MessageDigest
import java.security.SecureRandom
import kr.signpost.ilog.core.data.Trace

class GoogleToken(val idToken: String, val name: String?)

/** 사람이 할 수 있는 일을 담은 실패. */
class GoogleFault(message: String, cause: Throwable? = null) : Exception(message, cause)

/** Google 에 "이 사람이 누구인가" 를 묻는 곳. 비밀번호는 Google 화면에만 적히고 앱은 보지 못한다. */
interface GoogleIdentity {
    /** 사람이 스스로 닫았으면 `null` 이다. @throws GoogleFault */
    suspend fun ask(context: Context, clientId: String, nonceHash: String): GoogleToken?

    /** 로그아웃하면 다음에 계정을 다시 고르게 한다. */
    suspend fun forget(context: Context)
}

/** 이 기기에 등록된 Google 계정을 시스템 창으로 고르게 한다. */
class DeviceGoogleIdentity : GoogleIdentity {
    override suspend fun ask(context: Context, clientId: String, nonceHash: String): GoogleToken? {
        val option = GetSignInWithGoogleOption.Builder(clientId).setNonce(nonceHash).build()
        val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
        return try {
            val credential = CredentialManager.create(context).getCredential(context, request).credential
            if (credential !is CustomCredential || credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) throw GoogleFault(TRY_AGAIN)
            GoogleIdTokenCredential.createFrom(credential.data).let { GoogleToken(it.idToken, it.displayName) }
        } catch (_: GetCredentialCancellationException) {
            null
        } catch (error: NoCredentialException) {
            throw GoogleFault("이 휴대폰에 등록된 Google 계정이 없어요. 휴대폰 설정에서 계정을 추가한 뒤 다시 눌러 주세요.", error)
        } catch (error: GetCredentialException) {
            Trace.fault("google", "계정을 받지 못함: ${error.type}")
            throw GoogleFault(TRY_AGAIN, error)
        } catch (error: GoogleIdTokenParsingException) {
            throw GoogleFault(TRY_AGAIN, error)
        }
    }

    override suspend fun forget(context: Context) {
        try {
            CredentialManager.create(context).clearCredentialState(ClearCredentialStateRequest())
        } catch (error: ClearCredentialException) {
            Trace.note("google", "고른 계정을 잊지 못함: ${error.type}")
        }
    }

    private companion object {
        const val TRY_AGAIN = "Google 계정을 불러오지 못했어요. 잠시 후 다시 시도하거나 이메일로 로그인해 주세요."
    }
}

/** 한 번만 쓰는 값. Google 에는 해시를, 서버에는 원문을 보내 훔친 토큰을 다시 쓰지 못하게 한다. */
internal object Nonce {
    fun make(): String = ByteArray(32).also(SecureRandom()::nextBytes).let { Base64.encodeToString(it, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING) }

    @OptIn(ExperimentalStdlibApi::class)
    fun hash(nonce: String): String = MessageDigest.getInstance("SHA-256").digest(nonce.encodeToByteArray()).toHexString()
}
