plugins { id("ilog.jvm") }

dependencies {
    api(projects.core.model)
    api(libs.coroutines.core)
    implementation(libs.okhttp)
    implementation(libs.okhttp.coroutines)
    testImplementation(libs.okhttp.mockwebserver)
}
