/** 모듈의 약속과 서버와의 계약을 지키는 검사. 앱에는 들어가지 않는다. */
plugins { id("ilog.jvm") }

dependencies {
    testImplementation(projects.core.model)
    testImplementation(projects.core.network)
}

tasks.test {
    // 저장소의 파일을 직접 읽으므로, 그 파일이 바뀌면 다시 검사해야 한다.
    val root = rootProject.layout.projectDirectory
    systemProperty("ilog.android", root.asFile.path)
    systemProperty("ilog.core", root.dir("../../packages/core/src").asFile.path)
    inputs.files(fileTree(root) { include("**/src/**/*.kt", "**/build.gradle.kts") }.filter { "/build/" !in it.invariantSeparatorsPath }).withPathSensitivity(PathSensitivity.RELATIVE)
    inputs.dir(root.dir("../../packages/core/src")).withPathSensitivity(PathSensitivity.RELATIVE)
}
