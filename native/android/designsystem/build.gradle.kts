plugins {
    id("ilog.android")
    id("ilog.compose")
}

dependencies {
    implementation(projects.core.model)
    implementation(projects.core.network)
    api(libs.haze)
    implementation(libs.haze.blur)
    implementation(libs.coil.compose)
    implementation(libs.androidx.core)
    implementation(libs.androidx.activity.compose)
}
