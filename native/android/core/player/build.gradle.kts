plugins {
    id("ilog.android")
    id("ilog.hilt")
}

dependencies {
    api(projects.core.model)
    api(libs.media3.exoplayer)
    implementation(projects.core.network)
    implementation(projects.core.data)
    implementation(libs.androidx.core)
    implementation(libs.media3.hls)
    implementation(libs.media3.okhttp)
    implementation(libs.media3.session)
    implementation(libs.okhttp)
    implementation(libs.coroutines.android)
}
