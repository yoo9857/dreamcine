plugins {
    id("ilog.android")
    id("ilog.compose")
}

dependencies {
    api(projects.core.model)
    api(libs.navigation3.runtime)
    implementation(projects.core.network)
    implementation(libs.navigation3.ui)
}
