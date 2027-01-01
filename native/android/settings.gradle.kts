pluginManagement {
    includeBuild("build-logic")
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    // 저장소는 여기서만 정한다. 모듈이 몰래 다른 곳에서 받아 오지 못한다.
    repositoriesMode = RepositoriesMode.FAIL_ON_PROJECT_REPOS
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "ilog-android"
enableFeaturePreview("TYPESAFE_PROJECT_ACCESSORS")

include(":app")
include(":core:model", ":core:network", ":core:data", ":core:billing", ":core:player")
include(":designsystem", ":navigation", ":shared")
include(
    ":feature:home",
    ":feature:quickwatch",
    ":feature:recommend",
    ":feature:watch",
    ":feature:series",
    ":feature:creator",
    ":feature:search",
    ":feature:onboarding",
    ":feature:profile",
    ":feature:library",
    ":feature:bonus",
    ":feature:account",
)
include(":checks")
