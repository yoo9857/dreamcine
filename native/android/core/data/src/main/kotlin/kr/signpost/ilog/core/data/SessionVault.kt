package kr.signpost.ilog.core.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.IOException
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kr.signpost.ilog.core.model.Me

/** 앱을 껐다 켜도 이어지는 로그인. [me] 를 함께 두어 인터넷이 없어도 누구인지 안다. */
@Serializable
data class StoredSession(val token: String, val me: Me)

interface SessionVault {
    fun load(): StoredSession?

    fun save(session: StoredSession)

    fun clear()
}

/**
 * 로그인 표를 기기의 보안 칩이 쥔 열쇠로 잠가 둔다. 파일이 새어 나가도 이 기기 밖에서는 열리지 않는다.
 * 열지 못하면(기기 초기화, 잠금 방식 변경) 로그아웃된 것으로 친다. 크레딧과 VIP 는 서버에 있어 다시 로그인하면 돌아온다.
 */
class KeystoreVault(context: Context) : SessionVault {
    private val file = AtomicFile(context.noBackupFilesDir.resolve("session"))

    override fun load(): StoredSession? {
        if (!file.baseFile.exists()) return null
        return try {
            val bytes = file.readFully()
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(TAG_BITS, bytes, 0, IV_BYTES))
            json.decodeFromString<StoredSession>(cipher.doFinal(bytes, IV_BYTES, bytes.size - IV_BYTES).decodeToString())
        } catch (error: GeneralSecurityException) {
            forget(error)
        } catch (error: IOException) {
            forget(error)
        } catch (error: SerializationException) {
            forget(error)
        } catch (error: IllegalArgumentException) {
            // 쓰다 만 파일이라 길이가 모자란다.
            forget(error)
        }
    }

    override fun save(session: StoredSession) {
        try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, key())
            val sealed = cipher.iv + cipher.doFinal(json.encodeToString(session).encodeToByteArray())
            val output = file.startWrite()
            try {
                output.write(sealed)
                file.finishWrite(output)
            } catch (error: IOException) {
                file.failWrite(output)
                throw error
            }
        } catch (error: GeneralSecurityException) {
            Trace.fault("session", "로그인을 저장하지 못함", error)
        } catch (error: IOException) {
            Trace.fault("session", "로그인을 저장하지 못함", error)
        }
    }

    override fun clear() = file.delete()

    private fun forget(error: Throwable): StoredSession? {
        Trace.fault("session", "저장된 로그인을 열지 못함", error)
        clear()
        return null
    }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance(PROVIDER).apply { load(null) }
        (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER).apply { init(spec) }.generateKey()
    }

    private companion object {
        const val PROVIDER = "AndroidKeyStore"
        const val ALIAS = "ilog.session"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val IV_BYTES = 12
        const val TAG_BITS = 128
        val json = Json { ignoreUnknownKeys = true }
    }
}
