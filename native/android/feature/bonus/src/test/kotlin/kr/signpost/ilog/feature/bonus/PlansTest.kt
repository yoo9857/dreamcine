package kr.signpost.ilog.feature.bonus

import kr.signpost.ilog.core.data.VipPlan
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PlansTest {
    private val monthly = VipPlan(VipPlan.Period.Monthly, "₩9,900", 9_900_000_000)

    @Test
    fun `아낀 만큼은 스토어의 값에서 셈한다`() {
        assertEquals(16, saving(VipPlan(VipPlan.Period.Yearly, "₩99,000", 99_000_000_000), monthly))
        assertNull("더 비싸면 싸다고 하지 않는다", saving(VipPlan(VipPlan.Period.Yearly, "₩130,000", 130_000_000_000), monthly))
        assertNull(saving(monthly, monthly))
        assertNull(saving(VipPlan(VipPlan.Period.Yearly, "₩99,000", 99_000_000_000), null))
    }

    @Test
    fun `한 달 값은 스토어의 화폐 모양을 따른다`() {
        assertEquals("₩8,250", monthlyShare(VipPlan(VipPlan.Period.Yearly, "₩99,000", 99_000_000_000)))
        assertEquals("US$5", monthlyShare(VipPlan(VipPlan.Period.Yearly, "US$69.99", 69_990_000)))
    }
}
