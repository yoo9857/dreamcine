import org.gradle.api.Project
import org.gradle.api.artifacts.MinimalExternalModuleDependency
import org.gradle.api.artifacts.VersionCatalogsExtension
import org.gradle.api.provider.Provider
import org.gradle.kotlin.dsl.getByType
import org.gradle.kotlin.dsl.withType
import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.tasks.KotlinCompile

internal fun Project.lib(alias: String): Provider<MinimalExternalModuleDependency> =
    extensions.getByType<VersionCatalogsExtension>().named("libs").findLibrary(alias).get()

/** 모든 모듈이 같은 엄격함으로 빌드된다. 경고는 쌓이면 아무도 읽지 않으므로 오류로 다룬다. */
internal fun Project.strictKotlin() {
    tasks.withType<KotlinCompile>().configureEach {
        compilerOptions {
            jvmTarget.set(JvmTarget.JVM_21)
            allWarningsAsErrors.set(true)
            freeCompilerArgs.addAll("-Xjsr305=strict", "-jvm-default=no-compatibility")
        }
    }
}

object Sdk {
    const val COMPILE = 37
    const val COMPILE_MINOR = 2
    const val TARGET = 37

    /** Android 8.0. 가변 글꼴과 알림 채널이 처음부터 있는 가장 낮은 판이다. */
    const val MIN = 26
}
