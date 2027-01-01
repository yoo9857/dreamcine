package kr.signpost.ilog.core.model

import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.serialization.Serializable

@Serializable
data class Comment(
    val id: String,
    val episodeId: String,
    val body: String,
    val parentId: String? = null,
    val createdAt: Instant,
    val updatedAt: Instant,
    val deleted: Boolean,
    val user: PublicUser,
    /** 서버가 스레드마다 앞의 3개만 싣는다. 나머지는 `parentId` 로 따로 받는다. */
    val replies: List<Comment>? = null,
) {
    /** 저장 과정의 미세한 시각 차이는 수정으로 보지 않는다. */
    val isEdited get() = !deleted && updatedAt - createdAt > 1.seconds

    companion object {
        const val REPLIES_PREVIEW_LIMIT = 3
    }
}

/** 좋아요, 팔로우, 차단이 함께 쓰는 응답. 요청한 동작에 해당하는 값만 온다. */
@Serializable
data class SocialResult(val followerCount: Int? = null, val likeCount: Int? = null, val liked: Boolean? = null, val blocked: Boolean? = null)

/** 신고할 것 하나. [Kind.label] 은 메뉴에 보이는 이름이다. 사람은 번호를 알 수 없어 작품이나 댓글로 신고한다. */
data class ReportTarget(val kind: Kind, val id: String) {
    enum class Kind(override val wire: String, val label: String) : Wire {
        Episode("EPISODE", "작품"),
        Series("SERIES", "시리즈"),
        Comment("COMMENT", "댓글"),
    }
}

enum class ReportReason(override val wire: String, val label: String) : Wire {
    Sexual("SEXUAL", "선정적인 내용"),
    Violence("VIOLENCE", "폭력적이거나 잔인한 내용"),
    Hate("HATE", "혐오, 괴롭힘"),
    Spam("SPAM", "스팸, 사기"),
    Copyright("COPYRIGHT", "저작권 침해"),
    MinorSafety("MINOR_SAFETY", "아동, 청소년 안전 문제"),
    Other("OTHER", "기타"),
}
