plugins { `kotlin-dsl` }

dependencies {
    implementation(libs.agp)
    implementation(libs.kotlin.gradle)
    implementation(libs.kotlin.compose)
    implementation(libs.kotlin.serialization)
    implementation(libs.ksp.gradle)
    implementation(libs.hilt.gradle)
}
