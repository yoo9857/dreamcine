plugins {
    id("ilog.android")
    id("ilog.hilt")
}

dependencies {
    api(projects.core.model)
    api(projects.core.network)
    implementation(libs.androidx.core)
    implementation(libs.androidx.datastore)
    implementation(libs.coroutines.android)
}
