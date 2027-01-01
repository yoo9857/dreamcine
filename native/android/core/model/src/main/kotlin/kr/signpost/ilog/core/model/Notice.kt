package kr.signpost.ilog.core.model

import kotlin.time.Instant
import kotlinx.serialization.Serializable

/** 서버가 남긴 소식 하나. 누구인지는 번호로만 오므로 이름을 말하지 않는다. */
@Serializable
data class InboxItem(val id: String, val type: InboxKind, val payload: Payload = Payload(), val readAt: Instant? = null, val createdAt: Instant) {
    @Serializable
    data class Payload(val episodeId: String? = null, val action: String? = null, val reason: String? = null)
}

@Serializable(InboxKind.Serializer::class)
enum class InboxKind(override val wire: String) : Wire {
    NewEpisode("NEW_EPISODE"),
    NewFollower("NEW_FOLLOWER"),
    NewComment("NEW_COMMENT"),
    NewLike("NEW_LIKE"),
    TranscodeDone("TRANSCODE_DONE"),
    TranscodeFailed("TRANSCODE_FAILED"),
    PublishFailed("PUBLISH_FAILED"),
    Moderation("MODERATION"),
    SubtitleDone("SUBTITLE_DONE"),
    SubtitleFailed("SUBTITLE_FAILED"),
    Unknown(""),
    ;

    internal object Serializer : OpenEnumSerializer<InboxKind>(entries, Unknown)
}
