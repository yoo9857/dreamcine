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

/** 출시용 앱은 크레딧은 서버, 결제는 Google Play, 계정은 기기의 Google 계정만 쓴다. */
@Module
@InstallIn(SingletonComponent::class)
internal object RewardsModule {
    @Provides
    @Singleton
    fun backend(api: Api, session: SessionStore, @AppScope scope: CoroutineScope): RewardsBackend = RewardsServer(api, session, scope)

    @Provides
    @Singleton
    fun shop(@ApplicationContext context: Context): VipShop = PlayShop(context)

    @Provides
    fun google(): GoogleIdentity = DeviceGoogleIdentity()
}
