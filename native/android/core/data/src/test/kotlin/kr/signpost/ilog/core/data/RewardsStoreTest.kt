package kr.signpost.ilog.core.data

import kotlin.time.Duration.Companion.days
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kr.signpost.ilog.core.model.Attendance
import kr.signpost.ilog.core.model.Boost
import kr.signpost.ilog.core.model.CreditEntry
import kr.signpost.ilog.core.model.EpisodeUnlock
import kr.signpost.ilog.core.model.MissionKind
import kr.signpost.ilog.core.model.Page
import kr.signpost.ilog.core.model.RewardClaim
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.core.model.Roulette
import kr.signpost.ilog.core.model.VipStatus
import kr.signpost.ilog.core.network.ApiError
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class RewardsStoreTest {
    private fun wallet(balance: Int = 130, free: Int = 0) =
        Rewards(balance, free, 100, Attendance(listOf(10, 10, 20), 2, claimedToday = false), Roulette(emptyList(), spunToday = false), VipStatus(isActive = false))

    private open class Backend(var answer: () -> Rewards) : RewardsBackend {
        var unlocks = 0

        override val isDemo = false

        override suspend fun rewards() = answer()

        override suspend fun claimAttendance() = RewardClaim(20, rewards = answer())

        override suspend fun spinRoulette() = RewardClaim(0, rewards = answer())

        override suspend fun unlock(episodeId: String, title: String?): EpisodeUnlock {
            unlocks += 1
            return EpisodeUnlock(isOpen = true, EpisodeUnlock.Spent.Credits, answer())
        }

        override suspend fun history(cursor: String?) = Page(emptyList<CreditEntry>())

        override suspend fun claimMission(kind: MissionKind) = RewardClaim(0, rewards = answer())

        override fun watched(episodeId: String, seconds: Double, isFromHome: Boolean) = Unit
    }

    @Test
    fun `지금 볼 수 있는 편수는 무료와 크레딧을 더한 것이다`() {
        assertEquals(3, wallet(balance = 130, free = 2).openable)
        assertEquals(70, wallet(balance = 130).toNextEpisode)
        assertEquals(100, wallet(balance = 100).toNextEpisode)
        assertEquals(20, wallet().attendance.next)
    }

    @Test
    fun `신규 보너스는 끝나는 날까지만 곱한다`() {
        val boosted = wallet().copy(boost = Boost(2, now + 3.days))
        assertEquals(40, boosted.worth(20, now = now))
        assertEquals(40, boosted.worth(20, daysAhead = 2, now = now))
        assertEquals(20, boosted.worth(20, daysAhead = 3, now = now))
        assertEquals(3, boosted.boost?.daysLeft(now))
        assertEquals(20, wallet().worth(20))
    }

    @Test
    fun `제도가 꺼져 있다는 답과 잠깐의 실패를 가른다`() = runTest {
        val backend = Backend { wallet() }
        val store = RewardsStore(backend)
        store.refresh()
        assertEquals(130, store.state.value.rewards?.balance)
        backend.answer = { throw ApiError.Offline() }
        store.refresh()
        assertEquals("알고 있던 값은 남는다", 130, store.state.value.rewards?.balance)
        backend.answer = { throw fault("E_NOT_FOUND", 404) }
        store.refresh()
        assertTrue(store.state.value.isOff)
        assertNull(store.state.value.rewards)
    }

    @Test
    fun `여는 동안 또 눌러도 크레딧은 한 번만 쓴다`() = runTest {
        val hold = CompletableDeferred<Unit>()
        val backend = object : Backend({ wallet(balance = 30) }) {
            override suspend fun unlock(episodeId: String, title: String?): EpisodeUnlock {
                hold.await()
                return super.unlock(episodeId, title)
            }
        }
        val store = RewardsStore(backend)
        val first = async { store.unlock("a", null) }
        runCurrent()
        assertNull(store.unlock("a", null))
        hold.complete(Unit)
        assertEquals(true, first.await()?.isOpen)
        assertEquals(1, backend.unlocks)
        assertEquals(setOf("a"), store.opened.value)
        assertEquals(30, store.state.value.rewards?.balance)
    }
}
