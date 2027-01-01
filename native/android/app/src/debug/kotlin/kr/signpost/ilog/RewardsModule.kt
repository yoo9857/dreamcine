package kr.signpost.ilog

import android.content.Context
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kr.signpost.ilog.core.billing.PlayShop
import kr.signpost.ilog.core.data.AppScope
import kr.signpost.ilog.core.data.RewardsBackend
import kr.signpost.ilog.core.data.RewardsServer
import kr.signpost.ilog.core.data.SessionStore
import kr.signpost.ilog.core.data.VipShop
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.feature.account.DeviceGoogleIdentity
import kr.signpost.ilog.feature.account.GoogleIdentity
import okhttp3.OkHttpClient

/**
 * 개발용 앱은 서버에 제도를 켜기 전에도 크레딧을 만져 볼 수 있다. `-PilogRewards=server` 로 지으면 서버를 쓴다.
 * `-PilogLab=true` 로 지으면 가입부터 결제까지 이 PC 의 연습 서버로 해 본다.
 */
@Module
@InstallIn(SingletonComponent::class)
internal object RewardsModule {
    @Provides
    @Singleton
    fun backend(@ApplicationContext context: Context, api: Api, session: SessionStore, @AppScope scope: CoroutineScope): RewardsBackend =
        if (BuildConfig.DEMO_REWARDS) RewardsDemo(context.getSharedPreferences("rewards-demo", Context.MODE_PRIVATE)) else RewardsServer(api, session, scope)

    @Provides
    @Singleton
    fun shop(@ApplicationContext context: Context): VipShop = if (BuildConfig.IS_LAB) LabShop(context.getSharedPreferences("lab-shop", Context.MODE_PRIVATE)) else PlayShop(context)

    @Provides
    fun google(client: OkHttpClient): GoogleIdentity = if (BuildConfig.IS_LAB) LabGoogle(client) else DeviceGoogleIdentity()
}
