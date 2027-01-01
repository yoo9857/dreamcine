import com.android.build.api.dsl.ApplicationExtension

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.serialization")
    id("ilog.compose")
    id("ilog.hilt")
}

configure<ApplicationExtension> {
    namespace = "kr.signpost.ilog"
    compileSdk { version = release(Sdk.COMPILE) { minorApiLevel = Sdk.COMPILE_MINOR } }
    defaultConfig {
        minSdk { version = release(Sdk.MIN) }
        targetSdk { version = release(Sdk.TARGET) }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }
    lint {
        warningsAsErrors = true
        checkDependencies = true
        lintConfig = rootProject.file("lint.xml")
    }
}

strictKotlin()
