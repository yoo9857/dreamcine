package kr.signpost.ilog.core.model

import kotlin.time.Instant
import kotlinx.serialization.Serializable

@Serializable
data class PublicUser(
    val handle: String,
    val displayName: String,
    val avatarUrl: String? = null,
    /** 등급과 인증은 검색의 사용자 결과에는 오지 않는다. */
    val tier: MemberTier? = null,
    val isVerified: Boolean? = null,
    /** 구독 중일 때만 온다. */
    val isVip: Boolean? = null,
)

@Serializable
data class SeriesRef(
    val id: String,
    val title: String,
    val slug: String,
    /** 서버의 옛 캐시 항목에는 없을 수 있다. */
    val workType: WorkType? = null,
)

@Serializable
data class FeedItem(
    val episodeId: String,
    val title: String,
    val thumbUrl: String? = null,
    val durationSec: Int? = null,
    val ageRating: AgeRating,
    val viewCount: BigCount,
    val likeCount: Int,
    val publishedAt: Instant,
    val series: SeriesRef,
    val aspectRatio: Double? = null,
    val creator: PublicUser,
    val isLiked: Boolean,
) {
    val id get() = episodeId
    val workType get() = series.workType ?: WorkType.Series

    /** 숏폼 판정은 웹의 `rules/work-format.ts` 와 같다. 길이는 보지 않는다. */
    val isShortForm get() = workType == WorkType.ShortForm || (aspectRatio ?: 1.0) < 1

    /** 같은 시리즈의 다른 회차로 바꾼 것. 시리즈, 크리에이터, 화면비는 그대로다. */
    fun replacedBy(episode: Episode, poster: String?) = copy(
        episodeId = episode.id,
        title = episode.title,
        thumbUrl = episode.thumbUrl ?: poster ?: thumbUrl,
        durationSec = null,
        ageRating = episode.ageRating,
        viewCount = episode.viewCount,
        likeCount = episode.likeCount,
        publishedAt = episode.publishedAt ?: publishedAt,
        isLiked = false,
    )
}

@Serializable
data class Episode(
    val id: String,
    val seriesId: String,
    val seasonId: String? = null,
    val assetId: String? = null,
    val number: Int,
    val title: String,
    val description: String? = null,
    val thumbUrl: String? = null,
    val status: EpisodeStatus,
    val ageRating: AgeRating,
    val aiDisclosure: String? = null,
    val publishAt: Instant? = null,
    val publishedAt: Instant? = null,
    val viewCount: BigCount,
    val likeCount: Int,
    val commentCount: Int,
    val createdAt: Instant,
    val updatedAt: Instant,
)

@Serializable
data class Series(
    val id: String,
    val ownerId: String,
    val slug: String,
    val title: String,
    val synopsis: String? = null,
    val workType: WorkType,
    val posterUrl: String? = null,
    val ageRating: AgeRating,
    val isCompleted: Boolean,
    val commentsOff: Boolean,
    val episodeCount: Int,
    val totalViews: BigCount,
    val aspectRatio: Double? = null,
    val createdAt: Instant,
    val updatedAt: Instant,
)

@Serializable
data class SeriesDetail(val series: Series, val episodes: List<Episode>) {
    fun nextAfter(id: String): Episode? {
        val index = episodes.indexOfFirst { it.id == id }
        return if (index < 0) null else episodes.getOrNull(index + 1)
    }
}

@Serializable
data class TrendingTag(val name: String, val useCount: Int)

/** 화면에 들어가기 전에 이미 아는 것을 함께 넘겨, 새 화면이 빈 채로 뜨지 않게 한다. */
@Serializable
data class EpisodeRef(
    val id: String,
    val title: String? = null,
    val thumbUrl: String? = null,
    val aspectRatio: Double? = null,
    val creator: PublicUser? = null,
    /** 눌린 카드의 이름. 그 자리에서 화면이 커지며 열린다. 같은 영상이 두 곳에 보여도 섞이지 않는다. */
    val origin: String? = null,
) {
    constructor(item: FeedItem, place: String? = null) :
        this(item.id, item.title, item.thumbUrl, item.aspectRatio, item.creator, place?.let { "$it-${item.id}" })
}
