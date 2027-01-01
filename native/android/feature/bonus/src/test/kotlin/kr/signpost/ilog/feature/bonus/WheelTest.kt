package kr.signpost.ilog.feature.bonus

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class WheelTest {
    @Test
    fun `고른 칸의 가운데가 바늘 아래에 온다`() {
        for (from in listOf(0f, 47f, 1234f)) {
            for (index in 0 until 6) {
                val end = landing(index, 6, from, turns = 6)
                assertTrue("늘 앞으로 여섯 바퀴 넘게 돈다", end - from >= 6 * 360)
                val under = ((360 - end % 360) % 360 / 60).toInt()
                assertEquals(index, under)
            }
        }
    }

    @Test
    fun `바늘은 핀이 지날 때만 휘고, 멈춘 자리에서는 곧게 선다`() {
        assertTrue(flapAt(3.05f) > 10)
        for (lean in listOf(-0.26f, 0f, 0.26f)) assertEquals(0f, flapAt(7.5f + lean))
    }
}
