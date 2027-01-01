package kr.signpost.ilog.core.player

import androidx.core.net.toUri
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.MimeTypes
import androidx.media3.common.Player
import kr.signpost.ilog.core.model.Playback
import kr.signpost.ilog.core.model.Rendition
import kr.signpost.ilog.core.model.SubtitleTrack
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.ErrorCode

/** 데이터를 아낄 때의 상한. 360p 화질이 이 안에 든다. */
private const val SAVING_BITRATE = 1_200_000

internal fun Playback.mediaItem(title: String?): MediaItem = MediaItem.Builder()
    .setUri(masterUrl)
    .setMimeType(MimeTypes.APPLICATION_M3U8)
    .setMediaMetadata(MediaMetadata.Builder().setTitle(title).setArtist("드림픽소").build())
    .setSubtitleConfigurations(subtitles.orEmpty().map { it.configuration() })
    .build()

private fun SubtitleTrack.configuration() = MediaItem.SubtitleConfiguration.Builder(url.toUri())
    .setId(url).setMimeType(MimeTypes.TEXT_VTT).setLanguage(language).setLabel(label).build()

/** [limit] 보다 높은 화질은 고르지 않는다. `null` 이면 회선에 맞춰 스스로 고른다. */
internal fun Player.limitVideo(limit: Rendition?, savesData: Boolean) {
    val parameters = trackSelectionParameters.buildUpon()
    if (limit == null) parameters.clearVideoSizeConstraints() else parameters.setMaxVideoSize(limit.width, limit.height)
    trackSelectionParameters = parameters.setMaxVideoBitrate(if (savesData) SAVING_BITRATE else Int.MAX_VALUE).build()
}

internal fun Player.showSubtitle(track: SubtitleTrack?) {
    trackSelectionParameters = trackSelectionParameters.buildUpon()
        .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, track == null)
        .setPreferredTextLanguage(track?.language)
        // 같은 언어에 직접 쓴 것과 자동 생성한 것이 함께 있을 수 있어 이름까지 맞춘다.
        .setPreferredTextLabels(*listOfNotNull(track?.label).toTypedArray())
        .build()
}

internal var Player.loops: Boolean
    get() = repeatMode == Player.REPEAT_MODE_ONE
    set(value) {
        repeatMode = if (value) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
    }

internal fun ApiError.asPhase(): PlayerPhase = when (code) {
    ErrorCode.PermAgeRestricted -> PlayerPhase.NeedsAgeConfirmation
    else -> PlayerPhase.Failed(userMessage, isTransient || code == ErrorCode.AssetNotReady)
}
