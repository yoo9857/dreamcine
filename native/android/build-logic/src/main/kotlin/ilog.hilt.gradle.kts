plugins {
    id("com.google.devtools.ksp")
    id("com.google.dagger.hilt.android")
}

dependencies {
    "implementation"(lib("hilt-android"))
    "ksp"(lib("hilt-compiler"))
}

// Hilt 2.61 이 데려오는 해석기는 Kotlin 2.4 까지만 읽는다. 우리가 쓰는 Kotlin 과 같은 판으로 맞춘다.
// Hilt 가 새 Kotlin 을 따라오면 지운다.
configurations.matching { it.name.startsWith("ksp") || it.name.startsWith("hiltAnnotationProcessor") }.configureEach {
    resolutionStrategy.force(lib("kotlin-metadata").get().toString())
}
