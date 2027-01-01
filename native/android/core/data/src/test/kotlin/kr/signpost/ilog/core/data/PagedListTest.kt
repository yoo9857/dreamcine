package kr.signpost.ilog.core.data

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kr.signpost.ilog.core.model.Page
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.ServerFault
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PagedListTest {
    @Test
    fun `이어 받으며 겹친 것은 한 번만 남긴다`() = runTest {
        val pages = mapOf(null to Page(listOf("a", "b"), "1"), "1" to Page(listOf("b", "c"), null))
        val list = PagedList({ it: String -> it }) { pages.getValue(it) }
        list.reload()
        list.loadMore()
        list.loadMore()
        assertEquals(listOf("a", "b", "c"), list.items)
        assertEquals(false, list.state.value.canLoadMore)
    }

    @Test
    fun `첫 로드가 실패하면 실패를, 새로고침이 실패하면 보던 것을 남긴다`() = runTest {
        var fails = true
        val list = PagedList({ it: String -> it }) { if (fails) throw ApiError.Offline() else Page(listOf("a")) }
        list.reload()
        assertTrue(list.state.value.phase is Phase.Failed)
        fails = false
        list.reload()
        fails = true
        list.reload()
        assertEquals(listOf("a"), list.items)
        assertEquals(Phase.Loaded, list.state.value.phase)
        assertTrue(list.state.value.moreError is ApiError.Offline)
    }

    @Test
    fun `커서가 낡았으면 처음부터 다시 받는다`() = runTest {
        var isStale = true
        val list = PagedList({ it: String -> it }) { cursor ->
            if (cursor != null && isStale) throw ApiError.Server(ServerFault(400, "E_FEED_INVALID_CURSOR", ""))
            Page(listOf(if (isStale) "old" else "new"), "c".takeIf { cursor == null })
        }
        list.reload()
        val more = launch { list.loadMore() }
        more.join()
        assertEquals(listOf("old"), list.items)
        assertNull(list.state.value.moreError)
        isStale = false
        list.reload()
        assertEquals(listOf("new"), list.items)
    }

    @Test
    fun `늦게 온 옛 응답은 버린다`() = runTest {
        val slow = CompletableDeferred<Page<String>>()
        var calls = 0
        val list = PagedList({ it: String -> it }) { if (calls++ == 0) slow.await() else Page(listOf("new")) }
        launch { list.reload() }
        runCurrent()
        list.reload()
        slow.complete(Page(listOf("old")))
        runCurrent()
        assertEquals(listOf("new"), list.items)
    }

    @Test
    fun `화면을 떠나 취소되면 다음에 다시 받는다`() = runTest {
        val list = PagedList({ it: String -> it }) { CompletableDeferred<Page<String>>().await() }
        val job = launch { list.reload() }
        runCurrent()
        job.cancel()
        job.join()
        assertEquals(Phase.Idle, list.state.value.phase)
    }
}
