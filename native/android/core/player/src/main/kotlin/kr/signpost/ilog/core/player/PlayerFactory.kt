package kr.signpost.ilog.core.player

import android.content.Context
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.LoadControl
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.time.Clock
import kotlinx.coroutines.CoroutineScope
import kr.signpost.ilog.core.data.ActivityLog
import kr.signpost.ilog.core.data.AppScope
import kr.signpost.ilog.core.data.Connectivity
import kr.signpost.ilog.core.data.HistoryEntry
import kr.signpost.ilog.core.data.RewardsBackend
import kr.signpost.ilog.core.data.SessionStore
import kr.signpost.ilog.core.data.SettingsStore
import kr.signpost.ilog.core.data.WatchHistory
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.network.Api
import okhttp3.OkHttpClient

internal val movieSound: AudioAttributes =
    AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build()

/** 아직 보지 않는 영상은 첫 부분만 받아 데이터를 아낀다. 보기 시작하면 보통대로 받는다. */
@OptIn(UnstableApi::class)
internal class PatientLoadControl : DefaultLoadControl() {
    @Volatile
    var isWarmOnly = false

    override fun shouldContinueLoading(parameters: LoadControl.Parameters): Boolean =
        !(isWarmOnly && parameters.bufferedDurationUs > WARM_US) && super.shouldContinueLoading(parameters)

    private companion object {
        const val WARM_US = 2_000_000L
    }
}

/** 재생기를 만들 때 로그인 상태, 시청 기록, 저장 공간을 늘 같은 방식으로 잇는다. */
@OptIn(UnstableApi::class)
@Singleton
class PlayerFactory @Inject constructor(
    @ApplicationContext private val context: Context,
    client: OkHttpClient,
    private val api: Api,
    private val session: SessionStore,
    private val settings: SettingsStore,
    private val history: WatchHistory,
    private val activity: ActivityLog,
    private val connectivity: Connectivity,
    private val rewards: RewardsBackend,
    private val policy: WatchPolicy,
    @AppScope private val scope: CoroutineScope,
) {
    /** 영상 조각은 주소가 같으면 내용도 같다(immutable). 다시 볼 때와 되돌려 볼 때 새로 받지 않는다. */
    private val sources by lazy {
        val cache = SimpleCache(File(context.cacheDir, "media"), LeastRecentlyUsedCacheEvictor(CACHE_BYTES), StandaloneDatabaseProvider(context))
        CacheDataSource.Factory()
            .setCache(cache)
            .setUpstreamDataSourceFactory(OkHttpDataSource.Factory(client))
            .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
    }

    /** [describe] 는 기록할 때 부른다. 재생이 시작된 뒤에 알게 된 제목과 크리에이터도 남기기 위해서다. */
    fun make(ref: EpisodeRef, describe: () -> EpisodeRef = { ref }): PlayerEngine {
        val buffer = PatientLoadControl()
        val exo = ExoPlayer.Builder(context)
            .setMediaSourceFactory(DefaultMediaSourceFactory(sources))
            .setLoadControl(buffer)
            .setAudioAttributes(movieSound, true)
            .setHandleAudioBecomingNoisy(true)
            .build()
        val reporter = WatchReporter(ref.id, api, session, policy, scope)
        reporter.onWatched = recorder(describe)
        val isSamePerson = ownership()
        reporter.onActivity = { seconds, isCompleted ->
            if (isSamePerson()) {
                activity.record(seconds, isCompleted)
                rewards.watched(ref.id, seconds, reporter.isFromHome)
            }
        }
        return PlayerEngine(ref, exo, buffer, api, connectivity, reporter, rewards::access, ExoTuning(exo, connectivity) { settings.now.savesData })
    }

    fun recorder(describe: () -> EpisodeRef): (Watched) -> Unit {
        val isSamePerson = ownership()
        return { watched ->
            val known = describe()
            known.title?.takeIf { isSamePerson() }?.let { title ->
                history.record(
                    HistoryEntry(known.id, title, known.thumbUrl, known.aspectRatio, known.creator, watched.position, watched.duration, watched.isCompleted, Clock.System.now()),
                )
            }
        }
    }

    /**
     * 회원이 보던 것은 그 회원에게만 남긴다. 보는 도중 로그인이 풀리거나 다른 사람으로 바뀌면 더 기록하지 않는다.
     * 비회원으로 보다가 로그인한 경우에는 보던 것을 그대로 이어 준다.
     */
    private fun ownership(): () -> Boolean {
        val viewer = session.handle.value
        return { viewer == null || viewer == session.handle.value }
    }

    /** 이어볼 위치. 끝까지 본 영상은 처음부터 튼다. */
    fun resumePoint(id: String): Int? = history[id]?.takeIf { it.isResumable }?.position

    private companion object {
        const val CACHE_BYTES = 256L * 1024 * 1024
    }
}
