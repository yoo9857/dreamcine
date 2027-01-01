package kr.signpost.ilog.feature.bonus

import kr.signpost.ilog.core.model.MemberTier
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PointPlanTest {
    private val nothing = Habit.entries.associateWith { 0 }

    @Test
    fun `아무것도 하지 않아도 함께한 날은 쌓인다`() {
        val plan = PointPlan(nothing)
        assertEquals(2.0, plan.perDay, 0.001)
        assertEquals(250, plan.daysTo(500))
    }

    @Test
    fun `하루 한 시간을 보면 다섯 점이 더 쌓인다`() {
        val hour = Habit.Watch.steps.indexOf(60)
        val plan = PointPlan(nothing + (Habit.Watch to hour))
        assertEquals(7.0, plan.perDay, 0.001)
        assertEquals(72, plan.daysTo(500))
    }

    @Test
    fun `한 달 단위로 고른 것은 하루 몫으로 나눈다`() {
        val plan = PointPlan(nothing + (Habit.Publish to Habit.Publish.steps.indexOf(30)))
        assertEquals(42.0, plan.perDay, 0.001)
    }

    @Test
    fun `보기만으로는 다이아몬드에 닿지 않는다`() {
        val most = Habit.entries.filterNot { it.isCreating }.associateWith { it.steps.lastIndex }
        assertNull(PointPlan(nothing + most).daysTo(TierPolicy.minimumPoints(MemberTier.Diamond)))
    }

    @Test
    fun `가장 부지런해도 항목의 상한을 넘지 않는다`() {
        val plan = PointPlan(Habit.entries.associateWith { it.steps.lastIndex })
        assertTrue(plan.points(1_000_000) <= TierPolicy.Activity.entries.sumOf { it.mostPoints })
    }

    @Test
    fun `걸리는 날은 읽기 쉬운 단위로 말한다`() = assertEquals(listOf("59일", "2개월", "2년"), listOf(59, 60, 730).map(PointPlan::span))
}
