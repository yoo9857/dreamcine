import org.jetbrains.kotlin.compose.compiler.gradle.ComposeCompilerGradlePluginExtension

plugins { id("org.jetbrains.kotlin.plugin.compose") }

configure<ComposeCompilerGradlePluginExtension> {
    // 우리 데이터는 모두 바뀌지 않는 값이다. 목록을 받는 화면도 값이 같으면 다시 그리지 않는다.
    stabilityConfigurationFiles.add(rootProject.layout.projectDirectory.file("stability.conf"))
}

dependencies {
    "implementation"(platform(lib("compose-bom")))
    "implementation"(lib("compose-ui"))
    "implementation"(lib("compose-foundation"))
    "implementation"(lib("compose-animation"))
    "implementation"(lib("compose-material3"))
    "implementation"(lib("lifecycle-runtime-compose"))
}
