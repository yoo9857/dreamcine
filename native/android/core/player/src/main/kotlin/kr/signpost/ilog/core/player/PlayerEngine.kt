package kr.signpost.ilog.core.player

import androidx.annotation.OptIn
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.Connectivity
import kr.signpost.ilog.core.data.Trace
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.Playback
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints

private const val TICK_MS = 250L

/** 재생 하나를 책임진다. 시청, 추천, 바로보기가 같은 엔진을 쓴다. 다 쓰면 [release] 를 꼭 불러야 한다. */
@OptIn(UnstableApi::class)
class PlayerEngine internal constructor(
    val ref: EpisodeRef,
    private val exo: ExoPlayer,
    private val buffer: PatientLoadControl,
    private val api: Api,
    private val connectivity: Connectivity,
    internal val reporter: WatchReporter,
    private val access: (Playback) -> Playback,
    tuning: ExoTuning,
) : PlayerTuning by tuning {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mutable = tuning.state
    private val clock = MutableStateFlow(0L)
    private var ticking: Job? = null
    private var recovering: Job? = null
    private var wantsToPlay = false
    private var isReleased = false
    private var hasRecovered = false
    private var isUnlocked = false

    val state: StateFlow<PlayerState> = mutable.asStateFlow()

    /** 밀리초. 재생하는 동안 1초에 네 번 바뀐다. */
    val position: StateFlow<Long> = clock.asStateFlow()

    /** 화면에 붙일 때만 쓴다. 조작은 모두 이 클래스를 거친다. */
    val player: Player get() = exo

    var isLooping: Boolean by exo::loops

    /** 훑어보기의 소리 없는 재생. 조회수와 시청 기록에 넣지 않는다. */
    var isPreview: Boolean by reporter::isPaused

    var isFromHome: Boolean by reporter::isFromHome

    /** 열지 않은 회차에서 보여 주는 앞부분의 끝(밀리초). 끝까지 볼 수 있으면 `null` 이다. */
    private val previewEnd get() = state.value.playback?.access?.takeUnless { it.isOpen || isUnlocked }?.previewSec?.times(1000L)

    init {
        exo.addListener(Listener())
    }

    // 불러오기

    /** [autoplay] 가 거짓이면 첫 장면까지만 받아 둔다. 다음 영상으로 넘겼을 때 기다림이 없다. */
    fun load(autoplay: Boolean = true, resumeAt: Int? = null, known: Playback? = null) {
        wantsToPlay = autoplay
        buffer.isWarmOnly = !autoplay
        if (isReleased || state.value.phase == PlayerPhase.Loading) return
        recovering?.cancel()
        mutable.update { it.copy(phase = PlayerPhase.Loading) }
        scope.launch {
            try {
                val playback = access(known ?: api.send(Endpoints.playback(ref.id)))
                // 서버 기록이 다른 기기까지 아우르므로 먼저 쓰고, 없으면 이 기기의 기록을 쓴다.
                val from = playback.startAtSec.takeIf { it > 0 } ?: resumeAt ?: 0
                val end = playback.access?.takeUnless { it.isOpen || isUnlocked }?.previewSec ?: (playback.durationSec - 2)
                begin(playback, if (from < end) from else 0)
            } catch (error: ApiError) {
                mutable.update { it.copy(phase = error.asPhase()) }
                if (error is ApiError.Offline) retryWhenOnline()
            }
        }
    }

    /** 끊긴 자리에서 다시 잇는다. 주소가 바뀌었을 수 있어 재생 정보부터 새로 받는다. */
    fun retry() = load(resumeAt = (clock.value / 1000).toInt().takeIf { it > 0 })

    private fun begin(playback: Playback, startAt: Int) {
        val tracks = playback.subtitles.orEmpty()
        exo.setMediaItem(playback.mediaItem(ref.title), startAt * 1000L)
        clock.value = startAt * 1000L
        mutable.update { it.copy(phase = PlayerPhase.Ready, playback = playback, hasEnded = false, resumedFrom = if (isPreview || startAt == 0) null else startAt) }
        select(tracks.firstOrNull { it.isDefault } ?: tracks.firstOrNull { it.language == "ko" })
        select(state.value.quality)
        exo.prepare()
        if (wantsToPlay) play()
    }

    // 조작

    fun play() {
        wantsToPlay = true
        buffer.isWarmOnly = false
        if (!state.value.isReady || state.value.isLocked) return
        if (state.value.hasEnded) seek(0)
        exo.play()
    }

    fun pause() {
        wantsToPlay = false
        exo.pause()
        saveProgress()
    }

    fun togglePlay() = if (state.value.isPlaying) pause() else play()

    fun seek(toMs: Long) {
        val end = previewEnd
        val target = toMs.coerceIn(0, end ?: maxOf(0, state.value.durationMs - 200))
        clock.value = target
        mutable.update { it.copy(hasEnded = false) }
        exo.seekTo(target)
        if (end != null && target >= end) reachPreviewEnd()
    }

    fun skip(byMs: Long) = seek(clock.value + byMs)

    fun startOver() {
        dismissResumeNotice()
        seek(0)
        play()
    }

    /** 이 회차가 열렸다. 멈춘 자리에서 이어 본다. */
    fun unlock() {
        isUnlocked = true
        mutable.update { it.copy(isLocked = false) }
        play()
    }

    /** 훑어보기는 처음으로 돌아가고, 보고 있던 영상은 멈춰 여는 방법을 묻는다. */
    private fun reachPreviewEnd() {
        if (isPreview) return seek(0)
        pause()
        mutable.update { it.copy(isLocked = true) }
    }

    fun dismissResumeNotice() = mutable.update { it.copy(resumedFrom = null) }

    fun saveProgress() {
        if (!state.value.hasEnded) reporter.save(clock.value / 1000.0, state.value.playback?.durationSec ?: 0)
    }

    fun release() {
        if (isReleased) return
        saveProgress()
        isReleased = true
        scope.cancel()
        exo.release()
    }

    // 관찰

    private fun tick() {
        clock.value = exo.currentPosition
        if (previewEnd?.let { exo.currentPosition >= it } == true) return reachPreviewEnd()
        reporter.tick(exo.currentPosition / 1000.0, state.value.playback?.durationSec ?: 0, exo.isPlaying)
    }

    private fun finish() = state.value.playback?.let { reporter.finish(it.durationSec) }

    private fun retryWhenOnline() {
        recovering = scope.launch {
            connectivity.link.first { !it.isOnline }
            connectivity.link.first { it.isOnline }
            load(wantsToPlay, resumeAt = (clock.value / 1000).toInt().takeIf { it > 0 })
        }
    }

    private inner class Listener : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) {
            ticking?.cancel()
            if (!isPlaying) return
            hasRecovered = false
            ticking = scope.launch {
                while (isActive) {
                    tick()
                    delay(TICK_MS)
                }
            }
        }

        override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
            // 전화가 오거나 이어폰이 빠져 시스템이 멈춘 것도 멈춤이다.
            mutable.update { it.copy(isPlaying = playWhenReady && !it.hasEnded) }
            if (!playWhenReady) saveProgress()
        }

        override fun onPlaybackStateChanged(playbackState: Int) {
            val ended = playbackState == Player.STATE_ENDED
            mutable.update { it.copy(isBuffering = playbackState == Player.STATE_BUFFERING, hasEnded = ended, isPlaying = exo.playWhenReady && !ended) }
            if (ended) {
                clock.value = state.value.durationMs
                finish()
                exo.pause()
            }
        }

        override fun onPositionDiscontinuity(oldPosition: Player.PositionInfo, newPosition: Player.PositionInfo, reason: Int) {
            // 되풀이 재생에서 한 바퀴를 다 본 것.
            if (reason == Player.DISCONTINUITY_REASON_AUTO_TRANSITION) finish()
        }

        override fun onRenderedFirstFrame() = mutable.update { it.copy(hasFrame = true) }

        override fun onPlayerError(error: PlaybackException) {
            Trace.fault("player", "재생 실패 ${ref.id}: ${error.errorCodeName}")
            // 다른 앱이 디코더를 가져갔거나 잠깐 꼬인 것은 한 번 다시 준비하면 풀린다.
            if (error.errorCode in 4000..4999 && !hasRecovered) {
                hasRecovered = true
                exo.prepare()
                return
            }
            mutable.update { it.copy(phase = PlayerPhase.Failed("영상을 재생하지 못했어요. 연결을 확인하고 다시 시도해 주세요.", canRetry = true), isPlaying = false) }
            if (!connectivity.isOnline()) retryWhenOnline()
        }
    }
}
