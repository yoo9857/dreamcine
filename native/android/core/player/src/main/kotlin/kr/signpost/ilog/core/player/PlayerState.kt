package kr.signpost.ilog.core.player

import kr.signpost.ilog.core.model.Playback
import kr.signpost.ilog.core.model.Rendition
import kr.signpost.ilog.core.model.SubtitleTrack

sealed interface PlayerPhase {
    data object Idle : PlayerPhase

    data object Loading : PlayerPhase

    data object Ready : PlayerPhase

    data object NeedsAgeConfirmation : PlayerPhase

    data class Failed(val message: String, val canRetry: Boolean) : PlayerPhase
}

/** 재생 위치는 여기 없다. 1초에 네 번 바뀌므로 [PlayerEngine.position] 으로 따로 흘려 화면 전체가 다시 그려지지 않게 한다. */
data class PlayerState(
    val phase: PlayerPhase = PlayerPhase.Idle,
    val playback: Playback? = null,
    /** 보겠다고 한 상태. 잠깐 끊겨 기다리는 동안에도 참이다. */
    val isPlaying: Boolean = false,
    val isBuffering: Boolean = false,
    val hasFrame: Boolean = false,
    val hasEnded: Boolean = false,
    /** 앞부분을 다 봤다. 회차를 열어야 이어진다. */
    val isLocked: Boolean = false,
    /** 이어보기로 시작했다면 그 위치(초). "처음부터" 를 권할 때 쓴다. */
    val resumedFrom: Int? = null,
    val isMuted: Boolean = false,
    val isFast: Boolean = false,
    val speed: Float = 1f,
    /** `null` 은 자동. 회선에 맞춰 스스로 고르게 둔다. */
    val quality: Rendition? = null,
    val subtitle: SubtitleTrack? = null,
) {
    val isReady get() = phase == PlayerPhase.Ready
    val durationMs get() = (playback?.durationSec ?: 0) * 1000L
}
