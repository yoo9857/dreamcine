plugins { id("ilog.app") }

android {
    defaultConfig {
        // 스토어에 올린 뒤에는 바꿀 수 없다. iPhone 앱과 같다.
        applicationId = "kr.signpost.ilog"
        versionCode = 1
        versionName = "1.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildFeatures { buildConfig = true }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            // `-PilogLab=true` 는 이 PC 의 연습 서버, 연습용 Google 계정, 연습용 가게로 가입부터 결제까지 해 보는 판이다.
            val isLab = providers.gradleProperty("ilogLab").orNull == "true"
            buildConfigField("boolean", "IS_LAB", "$isLab")
            buildConfigField("String", "ORIGIN", "\"${providers.gradleProperty("ilogOrigin").getOrElse(if (isLab) "http://10.0.2.2:3100" else "https://dreamfixo.com")}\"")
            // 개발하면서 본 것이 실제 작품의 조회수에 더해지면 안 된다.
            buildConfigField("boolean", "REPORTS_WATCHING", "false")
            // 서버에 크레딧 제도를 켜기 전에는 기기 안의 체험판으로 화면을 만져 본다.
            buildConfigField("boolean", "DEMO_REWARDS", "${!isLab && providers.gradleProperty("ilogRewards").orNull != "server"}")
        }
        release {
            buildConfigField("String", "ORIGIN", "\"https://dreamfixo.com\"")
            buildConfigField("boolean", "REPORTS_WATCHING", "true")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
}

dependencies {
    implementation(projects.core.model)
    implementation(projects.core.network)
    implementation(projects.core.data)
    implementation(projects.core.billing)
    implementation(projects.core.player)
    implementation(projects.designsystem)
    implementation(projects.navigation)
    implementation(projects.shared)
    implementation(projects.feature.home)
    implementation(projects.feature.quickwatch)
    implementation(projects.feature.recommend)
    implementation(projects.feature.watch)
    implementation(projects.feature.series)
    implementation(projects.feature.creator)
    implementation(projects.feature.search)
    implementation(projects.feature.onboarding)
    implementation(projects.feature.profile)
    implementation(projects.feature.library)
    implementation(projects.feature.bonus)
    implementation(projects.feature.account)

    implementation(libs.androidx.core)
    implementation(libs.androidx.splash)
    implementation(libs.androidx.activity.compose)
    implementation(libs.coroutines.android)
    implementation(libs.lifecycle.viewmodel.navigation3)
    implementation(libs.navigation3.ui)
    implementation(libs.hilt.viewmodel.compose)
    implementation(libs.coil.compose)
    implementation(libs.coil.okhttp)
    implementation(libs.okhttp)
    debugImplementation(libs.leakcanary)

    androidTestImplementation(platform(libs.compose.bom))
    androidTestImplementation(libs.compose.test)
    androidTestImplementation(libs.androidx.junit)
    debugImplementation(libs.compose.test.manifest)
}
