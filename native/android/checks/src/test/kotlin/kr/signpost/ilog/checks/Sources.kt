package kr.signpost.ilog.checks

import java.io.File

internal object Sources {
    val android = File(System.getProperty("ilog.android"))
    val core = File(System.getProperty("ilog.core"))

    /** ":feature:home" → 그 모듈의 앱 코드. */
    val modules: Map<String, List<File>> = android.walkTopDown()
        .onEnter { it.name !in setOf("build", "build-logic", "gradle", ".gradle", "src") }
        .filter { it.name == "build.gradle.kts" && it.parentFile != android }
        .associate { file ->
            val directory = file.parentFile
            val name = ":" + directory.relativeTo(android).invariantSeparatorsPath.replace('/', ':')
            name to File(directory, "src").walkTopDown().filter { it.extension == "kt" && "/test/" !in it.invariantSeparatorsPath }.toList()
        }

    /** 모듈이 적어 둔 다른 모듈. `projects.core.model` → ":core:model" */
    fun dependencies(module: String): Set<String> {
        val script = File(android, module.removePrefix(":").replace(':', '/') + "/build.gradle.kts").readText()
        val shared = if ("ilog.feature" in script) File(android, "build-logic/src/main/kotlin/ilog.feature.gradle.kts").readText() else ""
        val typed = Regex("""projects\.([\w.]+)""").findAll(script).map { ":" + it.groupValues[1].replace('.', ':') }
        val named = Regex("""project\("(:[\w:]+)"\)""").findAll(shared).map { it.groupValues[1] }
        return (typed + named).toSet()
    }

    fun ts(path: String) = File(core, path).readText()

    /** `export const Name = [ 'A', 'B' ] as const` 의 값들. */
    fun list(source: String, name: String): List<String> {
        val body = Regex("""export const $name = \[(.*?)] as const""", RegexOption.DOT_MATCHES_ALL).find(source)?.groupValues?.get(1) ?: error("$name 을 찾지 못함")
        return Regex("""'([^']+)'""").findAll(body.lines().filterNot { it.trim().startsWith("*") || it.trim().startsWith("/") }.joinToString("\n")).map { it.groupValues[1] }.toList()
    }
}
