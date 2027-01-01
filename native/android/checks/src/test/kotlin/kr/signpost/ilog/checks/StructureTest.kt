package kr.signpost.ilog.checks

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** 코드가 커져도 모양이 무너지지 않게 한다. 규칙을 바꾸려면 여기부터 바꾼다. */
class StructureTest {
    /** 아래 층일수록 앞에 온다. 자기보다 앞선 층만 쓸 수 있다. */
    private val layers = listOf(":core:model", ":core:network", ":core:data", ":core:billing", ":core:player", ":designsystem", ":navigation", ":shared", ":feature", ":app")

    private fun layer(module: String) = layers.indexOf(if (module.startsWith(":feature:")) ":feature" else module)

    private fun offenders(modules: Collection<String> = Sources.modules.keys, rule: (String) -> Boolean): List<String> =
        modules.flatMap { Sources.modules.getValue(it) }.flatMap { file -> file.readLines().mapIndexedNotNull { index, line -> "${file.name}:${index + 1} ${line.trim()}".takeIf { rule(line) } } }

    @Test
    fun `모듈을 모두 찾았다`() = assertTrue(Sources.modules.keys.toString(), Sources.modules.keys.containsAll(listOf(":app", ":shared", ":core:model", ":feature:home")) && Sources.modules.size >= 18)

    @Test
    fun `의존은 아래로만 흐르고 화면끼리는 서로 모른다`() {
        val wrong = (Sources.modules.keys - ":checks").flatMap { module -> Sources.dependencies(module).filter { layer(it) < 0 || layer(it) >= layer(module) }.map { "$module → $it" } }
        assertEquals(emptyList<String>(), wrong)
    }

    @Test
    fun `파일은 250줄을 넘지 않는다`() {
        val long = Sources.modules.values.flatten().associate { it.name to it.readLines().size }.filterValues { it > 250 }
        assertEquals(emptyMap<String, Int>(), long)
    }

    @Test
    fun `파일은 자기 모듈의 이름을 쓴다`() {
        val wrong = Sources.modules.flatMap { (module, files) ->
            val expected = "package kr.signpost.ilog" + if (module == ":app") "" else module.replace(':', '.')
            files.filter { file -> file.readLines().firstOrNull { it.startsWith("package ") } != expected }.map(File::getName)
        }
        assertEquals(emptyList<String>(), wrong)
    }

    @Test
    fun `서버와는 네트워크 층만 이야기한다`() =
        assertEquals(emptyList<String>(), offenders(Sources.modules.keys - setOf(":core:network", ":core:player", ":app")) { "import okhttp3" in it || "java.net.HttpURLConnection" in it })

    @Test
    fun `재생기는 재생 층만 만든다`() = assertEquals(emptyList<String>(), offenders(Sources.modules.keys - ":core:player") { "import androidx.media3.exoplayer" in it })

    @Test
    fun `색은 디자인 층에서만 정한다`() {
        // 관람 등급과 회원 등급의 색은 뜻이 정해진 색이라 그 자리에 둔다.
        val known = setOf("AudiencePicker.kt", "People.kt")
        assertEquals(emptyList<String>(), offenders(Sources.modules.keys - ":designsystem") { "Color(0x" in it }.filterNot { it.substringBefore(':') in known })
    }

    @Test
    fun `앱을 꺼뜨릴 수 있는 지름길을 쓰지 않는다`() =
        assertEquals(emptyList<String>(), offenders { line -> listOf("!!", "GlobalScope", "runBlocking", "lateinit var _", "Thread.sleep").any { it in line } && "//" !in line })

    @Test
    fun `취소를 삼키지 않는다`() =
        assertEquals(emptyList<String>(), offenders { Regex("""catch \(\w+: (Throwable|Exception)\)""").containsMatchIn(it) })

    @Test
    fun `쓰지 않는 import 가 없다`() {
        val operators = setOf("getValue", "setValue", "provideDelegate", "plus", "minus", "times")
        val unused = Sources.modules.values.flatten().flatMap { file ->
            val (imports, body) = file.readLines().partition { it.startsWith("import ") }
            val words = Regex("""\w+""").findAll(body.joinToString("\n")).map { it.value }.toSet()
            imports.map { it.substringAfterLast(" as ").substringAfterLast('.').trim() }.filter { it !in operators && it !in words }.map { "${file.name} $it" }
        }
        assertEquals(emptyList<String>(), unused)
    }

    @Test
    fun `남겨 둔 숙제가 없다`() = assertEquals(emptyList<String>(), offenders { "TODO" in it || "FIXME" in it || "println(" in it })
}
