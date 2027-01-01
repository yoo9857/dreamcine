package kr.signpost.ilog.core.data

import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kr.signpost.ilog.core.model.Attendance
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
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class VipPurchasesTest {
    private val api = FakeApi()
    private val shop = FakeShop()
    private val told = mutableListOf<PurchaseOutcome>()

    private fun wallet(isVip: Boolean) =
        Rewards(0, 0, 100, Attendance(listOf(10), 1, claimedToday = false), Roulette(emptyList(), spunToday = false), VipStatus(isActive = isVip))

    private inner class Backend : RewardsBackend {
        override val isDemo = false

        override suspend fun rewards() = wallet(isVip = false)

        override suspend fun claimAttendance() = RewardClaim(0, rewards = rewards())

        override suspend fun spinRoulette() = RewardClaim(0, rewards = rewards())

        override suspend fun unlock(episodeId: String, title: String?) = EpisodeUnlock(isOpen = true, EpisodeUnlock.Spent.Credits, rewards())

        override suspend fun history(cursor: String?) = Page(emptyList<CreditEntry>())

        override suspend fun claimMission(kind: MissionKind) = RewardClaim(0, rewards = rewards())

        override fun watched(episodeId: String, seconds: Double, isFromHome: Boolean) = Unit
    }

    private suspend fun TestScope.open(): Pair<VipPurchases, RewardsStore> {
        val session = signedIn(api, backgroundScope)
        runCurrent()
        session.isReady.first { it }
        val rewards = RewardsStore(Backend())
        rewards.refresh()
        val vip = VipPurchases(shop, api, rewards, session, backgroundScope)
        backgroundScope.launch { vip.outcomes.collect(told::add) }
        runCurrent()
        return vip to rewards
    }

    @Test
    fun `산 것을 서버가 받아 주면 VIP 가 켜진다`() = runTest {
        api.answers[PATH] = { wallet(isVip = true) }
        val (_, rewards) = open()
        shop.sell("a")
        runCurrent()
        assertEquals(listOf<PurchaseOutcome>(PurchaseOutcome.Active), told)
        assertTrue(rewards.state.value.rewards?.vip?.isActive == true)
    }

    @Test
    fun `서버에 닿지 못한 결제는 잃지 않고 나중에 켠다`() = runTest {
        api.answers[PATH] = { throw ApiError.Offline() }
        val (vip, rewards) = open()
        shop.sell("a")
        runCurrent()
        assertTrue(vip.isConfirming.value)
        advanceTimeBy(20.seconds)
        assertEquals(listOf<PurchaseOutcome>(PurchaseOutcome.Unconfirmed), told)
        assertEquals(4, api.count(PATH))
        assertTrue(vip.isUnconfirmed.value)
        api.answers[PATH] = { wallet(isVip = true) }
        vip.sync()
        runCurrent()
        assertEquals(PurchaseOutcome.Active, told.last())
        assertFalse(vip.isUnconfirmed.value)
        assertTrue(rewards.state.value.rewards?.vip?.isActive == true)
        // 한 번 받아 준 것은 앱으로 돌아올 때마다 다시 보내지 않는다.
        val sent = api.count(PATH)
        vip.sync()
        assertEquals(sent, api.count(PATH))
    }

    @Test
    fun `남의 구독은 켜지지 않고, 까닭을 말한다`() = runTest {
        api.answers[PATH] = { throw fault("E_VALIDATION", 422) }
        val (vip, rewards) = open()
        shop.owned = listOf(OwnedPurchase("b", isPending = false))
        assertEquals(PurchaseOutcome.OtherAccount, vip.restore())
        assertFalse(vip.isUnconfirmed.value)
        assertFalse(rewards.state.value.rewards?.vip?.isActive == true)
    }

    @Test
    fun `되살릴 것이 없을 때와 아직 내지 않은 결제를 가른다`() = runTest {
        val (vip) = open()
        assertEquals(PurchaseOutcome.NothingToRestore, vip.restore())
        shop.owned = listOf(OwnedPurchase("c", isPending = true))
        assertEquals(PurchaseOutcome.Pending, vip.restore())
        assertEquals(0, api.count(PATH))
    }

    private companion object {
        const val PATH = "membership/google"
    }
}
