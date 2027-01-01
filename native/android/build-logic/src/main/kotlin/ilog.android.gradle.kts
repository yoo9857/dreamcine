import com.android.build.api.dsl.LibraryExtension

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.plugin.serialization")
}

configure<LibraryExtension> {
    // ":feature:home" → kr.signpost.ilog.feature.home
    namespace = "kr.signpost.ilog" + path.replace(':', '.')
    compileSdk { version = release(Sdk.COMPILE) { minorApiLevel = Sdk.COMPILE_MINOR } }
    defaultConfig { minSdk { version = release(Sdk.MIN) } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }
    // 검사에서는 로그처럼 답이 필요 없는 안드로이드 함수를 아무 일도 하지 않게 둔다.
    testOptions { unitTests { isReturnDefaultValues = true } }
    lint {
        warningsAsErrors = true
        checkDependencies = false
        lintConfig = rootProject.file("lint.xml")
    }
}

strictKotlin()

dependencies {
    "testImplementation"(lib("junit"))
    "testImplementation"(lib("coroutines-test"))
}
