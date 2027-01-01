package kr.signpost.ilog

import android.content.Context
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import java.util.concurrent.TimeUnit
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineExceptionHandler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kr.signpost.ilog.core.data.AppScope
import kr.signpost.ilog.core.data.Connectivity
import kr.signpost.ilog.core.data.KeystoreVault
import kr.signpost.ilog.core.data.SessionVault
import kr.signpost.ilog.core.data.Trace
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.HttpApi
import kr.signpost.ilog.core.network.SessionCookies
import kr.signpost.ilog.core.player.WatchPolicy
import okhttp3.OkHttpClient

/** 앱이 쓰는 객체를 한 번만 만들어 잇는다. 나머지는 생성자에 적힌 대로 Hilt 가 잇고, 빠진 것은 컴파일할 때 드러난다. */
@Module
@InstallIn(SingletonComponent::class)
internal object AppModule {
    /** 화면보다 오래 사는 일. 하나가 실패해도 나머지는 계속되고, 앱이 꺼지지 않는다. */
    @Provides
    @Singleton
    @AppScope
    fun scope(): CoroutineScope = CoroutineScope(
        SupervisorJob() + Dispatchers.Default + CoroutineExceptionHandler { _, error -> Trace.fault("app", "뒤에서 하던 일이 실패", error) },
    )

    /** 연결을 함께 쓰려고 하나만 둔다. API, 그림, 영상이 같은 연결 위로 오간다. */
    @Provides
    @Singleton
    fun client(): OkHttpClient = OkHttpClient.Builder().connectTimeout(10, TimeUnit.SECONDS).build()

    @Provides
    @Singleton
    fun cookies() = SessionCookies(BuildConfig.ORIGIN)

    @Provides
    @Singleton
    fun vault(@ApplicationContext context: Context): SessionVault = KeystoreVault(context)

    @Provides
    @Singleton
    fun api(client: OkHttpClient, connectivity: Connectivity, cookies: SessionCookies): Api = HttpApi(
        BuildConfig.ORIGIN,
        client,
        connectivity,
        { line, isContractBroken -> if (isContractBroken) Trace.fault("network", line) else Trace.note("network", line) },
        cookies,
    )

    @Provides
    fun watchPolicy() = WatchPolicy { BuildConfig.REPORTS_WATCHING }
}
