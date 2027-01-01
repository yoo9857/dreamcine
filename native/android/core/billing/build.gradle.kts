plugins { id("ilog.android") }

dependencies {
    implementation(projects.core.data)
    implementation(libs.coroutines.android)
    implementation(libs.play.billing)
}
