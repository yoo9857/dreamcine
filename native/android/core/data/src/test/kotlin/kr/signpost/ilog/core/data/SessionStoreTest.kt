package kr.signpost.ilog.core.data

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kr.signpost.ilog.core.model.CsrfToken
import kr.signpost.ilog.core.model.SocialReply
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.SessionCookies
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class SessionStoreTest {
    private val api = FakeApi()
    private val vault = FakeVault()
    private val cookies = SessionCookies("https://dreamfixo.com")
    private val google = GoogleCredential("token", "nonce", "김하늘")

    private suspend fun TestScope.open(): SessionStore {
        val store = SessionStore(api, cookies, vault, backgroundScope)
        runCurrent()
        store.isReady.first { it }
        return store
    }

    @Test
    fun `저장된 로그인은 인터넷이 없어도 이어진다`() = runTest {
        vault.kept = StoredSession("t1", haneul)
        api.answers["me"] = { throw ApiError.Offline() }
        val store = open()
        store.refresh()
        assertEquals("haneul", store.handle.value)
        assertEquals("t1", cookies.token)
    }

    @Test
    fun `Google 로 처음 온 사람에게는 가입 정보를 묻는다`() = runTest {
        api.answers["auth/google"] = { SocialReply(SocialReply.Status.ProfileRequired, "haneul@example.com") }
        val store = open()
        assertEquals(SignInResult.NeedsProfile("haneul@example.com"), store.signIn(google))
        assertNull(store.me.value)
        assertNull(vault.kept)
    }

    @Test
    fun `Google 로 들어오면 다음에 켤 때도 로그인되어 있다`() = runTest {
        api.answers["auth/google"] = { SocialReply(SocialReply.Status.SignedIn).also { cookies.install("t2") } }
        api.answers["me"] = { haneul }
        val store = open()
        assertEquals(SignInResult.SignedIn, store.signIn(google))
        assertEquals("haneul", store.handle.value)
        assertEquals(StoredSession("t2", haneul), vault.kept)
    }

    @Test
    fun `서버에 닿지 못해도 이 기기에서는 로그아웃된다`() = runTest {
        vault.kept = StoredSession("t1", haneul)
        api.answers["auth/csrf"] = { throw ApiError.Offline() }
        val store = open()
        store.signOut()
        assertNull(store.handle.value)
        assertNull(cookies.token)
    }

    @Test
    fun `서버가 끊었을 때만 만료를 알린다`() = runTest {
        vault.kept = StoredSession("t1", haneul)
        val store = open()
        var told = 0
        backgroundScope.launch { store.expirations.collect { told += 1 } }
        runCurrent()
        api.sessionExpirations.emit(Unit)
        runCurrent()
        assertEquals(1, told)
        assertNull(store.handle.value)
        // 이미 나간 뒤에 도착한 옛 요청의 실패는 조용히 넘긴다.
        api.sessionExpirations.emit(Unit)
        runCurrent()
        assertEquals(1, told)
    }

    @Test
    fun `비밀번호가 틀리면 까닭을 가르지 않고 거절한다`() = runTest {
        api.answers["auth/csrf"] = { CsrfToken("c") }
        api.answers["auth/callback/credentials"] = { throw fault("E_AUTH_REQUIRED", 401) }
        assertEquals(SignInResult.Rejected, open().signIn("a@example.com", "wrong"))
        assertTrue(vault.kept == null)
    }
}
