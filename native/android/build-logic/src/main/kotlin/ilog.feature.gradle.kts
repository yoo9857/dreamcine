/** 화면 하나. 다른 화면 모듈은 여기에 적을 수 없고, 서로는 Route 로만 이어진다. (`:checks` 가 지킨다) */
plugins {
    id("ilog.android")
    id("ilog.compose")
    id("ilog.hilt")
}

dependencies {
    "implementation"(project(":core:model"))
    "implementation"(project(":core:network"))
    "implementation"(project(":core:data"))
    "implementation"(project(":core:player"))
    "implementation"(project(":designsystem"))
    "implementation"(project(":navigation"))
    "implementation"(project(":shared"))
    "implementation"(lib("androidx-activity-compose"))
    "implementation"(lib("hilt-viewmodel-compose"))
    "implementation"(lib("lifecycle-viewmodel-compose"))
}
