package kr.signpost.ilog.feature.bonus

import kr.signpost.ilog.core.model.Attendance
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.core.model.Roulette
import kr.signpost.ilog.core.model.VipStatus
import org.junit.Assert.assertEquals
import org.junit.Test

class EpisodeGaugeTest {
    private fun gauge(balance: Int, isVip: Boolean = false, cost: Int = 100) =
        EpisodeGauge.of(Rewards(balance, 2, cost, Attendance(listOf(10), 1, claimedToday = false), Roulette(emptyList(), spunToday = false), VipStatus(isVip)))

    @Test
    fun `한 편 값이 안 되면 모은 만큼 차고 남은 만큼을 말한다`() {
        assertEquals(EpisodeGauge(0f, isReached = false, "한 편 값까지 100 남았어요", "0 / 100"), gauge(0))
        assertEquals(EpisodeGauge(0.7f, isReached = false, "한 편 값까지 30 남았어요", "70 / 100"), gauge(70))
        assertEquals("VIP 도 얼마나 모였는지는 똑같이 보인다", gauge(70), gauge(70, isVip = true))
    }

    @Test
    fun `한 편 값이 모이면 켜지고 다음 편을 향해 다시 찬다`() {
        assertEquals(EpisodeGauge(1f, isReached = true, "크레딧으로 1편 볼 수 있어요", null), gauge(100))
        assertEquals(EpisodeGauge(0.5f, isReached = true, "크레딧으로 2편 볼 수 있어요", "다음 편까지 50"), gauge(250))
        assertEquals("2편 값이 모였어요", gauge(250, isVip = true).goal)
    }

    @Test
    fun `서버가 값을 잘못 보내도 멈추지 않는다`() {
        assertEquals(1f, gauge(3, cost = 0).filled)
    }
}
