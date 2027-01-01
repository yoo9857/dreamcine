package kr.signpost.ilog

import android.app.Application
import android.content.ComponentCallbacks2
import android.os.StrictMode
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.disk.DiskCache
import coil3.disk.directory
import coil3.memory.MemoryCache
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import coil3.request.crossfade
import dagger.hilt.android.HiltAndroidApp
import javax.inject.Inject
import kr.signpost.ilog.core.player.PlayerPool
import okhttp3.OkHttpClient

@HiltAndroidApp
class IlogApplication :
    Application(),
    SingletonImageLoader.Factory {
    @Inject lateinit var client: OkHttpClient

    @Inject lateinit var players: PlayerPool

    override fun onCreate() {
        super.onCreate()
        if (BuildConfig.DEBUG) watchForLeaks()
    }

    /** 닫지 않은 파일과 화면을 개발 중에 바로 알아챈다. */
    private fun watchForLeaks() {
        StrictMode.setVmPolicy(StrictMode.VmPolicy.Builder().detectActivityLeaks().detectLeakedClosableObjects().penaltyLog().build())
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= ComponentCallbacks2.TRIM_MEMORY_BACKGROUND) players.clear()
    }

    /** 서버가 그림에 immutable 을 붙이므로 디스크에 둔 것을 그대로 믿는다. 화면에 보일 크기로 줄여 올린다. */
    override fun newImageLoader(context: PlatformContext): ImageLoader = ImageLoader.Builder(context)
        .components { add(OkHttpNetworkFetcherFactory(callFactory = { client })) }
        .memoryCache { MemoryCache.Builder().maxSizePercent(context, 0.2).build() }
        .diskCache { DiskCache.Builder().directory(cacheDir.resolve("images")).maxSizeBytes(256L * 1024 * 1024).build() }
        .crossfade(180)
        .build()
}
