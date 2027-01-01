/** 안드로이드를 모르는 순수 코틀린 모듈. 에뮬레이터 없이 몇 초 만에 검사할 수 있다. */
plugins {
    id("org.jetbrains.kotlin.jvm")
    id("org.jetbrains.kotlin.plugin.serialization")
}

java {
    sourceCompatibility = JavaVersion.VERSION_21
    targetCompatibility = JavaVersion.VERSION_21
}

strictKotlin()

dependencies {
    "testImplementation"(lib("junit"))
    "testImplementation"(lib("coroutines-test"))
}
