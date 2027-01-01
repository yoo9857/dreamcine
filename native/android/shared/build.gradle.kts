plugins {
    id("ilog.android")
    id("ilog.compose")
    id("ilog.hilt")
}

dependencies {
    implementation(projects.core.model)
    implementation(projects.core.network)
    implementation(projects.core.data)
    implementation(projects.core.player)
    implementation(projects.designsystem)
    implementation(projects.navigation)
    implementation(libs.media3.compose)
    implementation(libs.hilt.viewmodel.compose)
    implementation(libs.lifecycle.viewmodel.compose)
    implementation(libs.androidx.browser)
    implementation(libs.androidx.core)
    implementation(libs.androidx.activity.compose)
}
