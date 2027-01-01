package kr.signpost.ilog.core.data

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PersonalValueTest {
    private class Memory : PersonalFiles<List<String>> {
        val kept = mutableMapOf<String?, List<String>>()

        override fun read(owner: String?) = kept[owner]

        override fun write(owner: String?, value: List<String>) {
            kept[owner] = value
        }
    }

    private val files = Memory()
    private val owner = MutableStateFlow<String?>("haneul")

    private fun TestScope.make() = PersonalValue(files, emptyList(), owner, backgroundScope, StandardTestDispatcher(testScheduler)) { recent, saved -> (recent + saved).distinct() }

    @Test
    fun `앞사람의 기록은 뒷사람에게 보이지 않고 돌아오면 그대로 있다`() = runTest {
        val history = make()
        runCurrent()
        history.update { listOf("rain") + it }
        runCurrent()
        assertEquals(listOf("rain"), history.value.value)

        // 저장을 기다리는 사이에 바뀌어도 잃지 않는다.
        owner.value = "bada"
        runCurrent()
        assertEquals(emptyList<String>(), history.value.value)
        history.update { listOf("snow") + it }
        advanceTimeBy(1_000)

        owner.value = "haneul"
        runCurrent()
        assertEquals(listOf("rain"), history.value.value)
        assertEquals(listOf("snow"), files.kept["bada"])
    }

    @Test
    fun `파일을 읽는 사이에 본 것도 남는다`() = runTest {
        files.kept["haneul"] = listOf("old")
        val history = make()
        history.update { listOf("new") + it }
        advanceTimeBy(1_000)
        assertEquals(listOf("new", "old"), files.kept["haneul"])
    }
}
