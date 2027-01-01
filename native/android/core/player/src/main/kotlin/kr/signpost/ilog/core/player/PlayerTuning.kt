package kr.signpost.ilog.core.player

import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import kr.signpost.ilog.core.data.Connectivity
import kr.signpost.ilog.core.model.Rendition
import kr.signpost.ilog.core.model.SubtitleTrack

/** 보는 사람이 고르는 것: 소리, 빠르기, 화질, 자막. */
interface PlayerTuning {
    fun setMuted(muted: Boolean)

    fun setFast(fast: Boolean)

    fun setSpeed(speed: Float)

    fun select(quality: Rendition?)

    fun select(subtitle: SubtitleTrack?)
}

/** 재생 상태도 여기에 있다. [PlayerEngine] 이 같은 상태에 재생과 위치를 더한다. */
@OptIn(UnstableApi::class)
internal class ExoTuning(private val exo: ExoPlayer, private val connectivity: Connectivity, private val savesData: () -> Boolean) : PlayerTuning {
    val state = MutableStateFlow(PlayerState())

    override fun setMuted(muted: Boolean) {
        exo.volume = if (muted) 0f else 1f
        // 소리 없는 재생이 듣고 있던 음악을 끊으면 안 된다.
        exo.setAudioAttributes(movieSound, !muted)
        state.update { it.copy(isMuted = muted) }
    }

    /** 누르고 있는 동안만 2배속. */
    override fun setFast(fast: Boolean) {
        if (state.value.isFast == fast || (fast && !state.value.isPlaying)) return
        exo.setPlaybackSpeed(if (fast) 2f else state.value.speed)
        state.update { it.copy(isFast = fast) }
    }

    override fun setSpeed(speed: Float) {
        exo.setPlaybackSpeed(speed)
        state.update { it.copy(speed = speed) }
    }

    /** 모바일 데이터를 아끼는 중이면 자동일 때만 낮은 화질로 묶는다. 직접 고른 화질은 존중한다. */
    override fun select(quality: Rendition?) {
        val limit = quality ?: state.value.playback?.takeIf { it.access?.maxQuality != null }?.allowedRenditions?.maxByOrNull { it.height }
        exo.limitVideo(limit, savesData = quality == null && savesData() && connectivity.link.value.isMetered)
        state.update { it.copy(quality = quality) }
    }

    override fun select(subtitle: SubtitleTrack?) {
        exo.showSubtitle(subtitle)
        state.update { it.copy(subtitle = subtitle) }
    }
}
