package kr.signpost.ilog.core.data

import kotlin.time.Duration.Companion.days
import kotlin.time.Instant
import kr.signpost.ilog.core.model.AgeRating
import kr.signpost.ilog.core.model.BigCount
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.core.model.SeriesRef
import kr.signpost.ilog.core.model.WorkType

internal val now = Instant.parse("2026-12-31T12:00:00Z")

internal fun work(id: String, creator: String = "a", type: WorkType = WorkType.Film, ageDays: Int = 60) = FeedItem(
    episodeId = id,
    title = "작품 $id",
    ageRating = AgeRating.All,
    viewCount = BigCount(0),
    likeCount = 0,
    publishedAt = now - ageDays.days,
    series = SeriesRef("s-$id", "시리즈 $id", id, type),
    creator = PublicUser(creator, creator.uppercase()),
    isLiked = false,
)
