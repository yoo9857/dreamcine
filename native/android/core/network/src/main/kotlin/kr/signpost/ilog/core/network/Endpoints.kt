package kr.signpost.ilog.core.network

import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kr.signpost.ilog.core.model.Comment
import kr.signpost.ilog.core.model.CreditEntry
import kr.signpost.ilog.core.model.Episode
import kr.signpost.ilog.core.model.EpisodeUnlock
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.InboxItem
import kr.signpost.ilog.core.model.MissionKind
import kr.signpost.ilog.core.model.Page
import kr.signpost.ilog.core.model.Playback
import kr.signpost.ilog.core.model.ReportReason
import kr.signpost.ilog.core.model.ReportTarget
import kr.signpost.ilog.core.model.RewardClaim
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.core.model.SearchKind
import kr.signpost.ilog.core.model.SearchResult
import kr.signpost.ilog.core.model.SeriesDetail
import kr.signpost.ilog.core.model.SocialResult
import kr.signpost.ilog.core.model.TrendingTag

enum class FeedKind(val wire: String, val label: String) { Latest("latest", "최신"), Popular("popular", "인기"), Following("following", "팔로잉") }

/** 앱이 쓰는 서버 계약의 전부. 정본은 저장소 루트의 `openapi.json` 과 `packages/core/src/schemas` 다. */
object Endpoints {
    private fun paging(cursor: String?, limit: Int) = buildList {
        add("limit" to limit.toString())
        if (cursor != null) add("cursor" to cursor)
    }

    // 카탈로그

    fun feed(kind: FeedKind, cursor: String? = null, limit: Int = 20) =
        Endpoint(listOf("feed"), Page.serializer(FeedItem.serializer()), query = listOf("type" to kind.wire) + paging(cursor, limit))

    fun tag(name: String, cursor: String? = null, limit: Int = 20) =
        Endpoint(listOf("tags", name, "episodes"), Page.serializer(FeedItem.serializer()), query = paging(cursor, limit))

    /** 서버 규칙: 2자 이상 50자 이하. */
    fun search(text: String, kind: SearchKind, cursor: String? = null) =
        Endpoint(listOf("search"), Page.serializer(SearchResult.serializer()), query = listOf("q" to text.take(50), "type" to kind.wire) + paging(cursor, 20))

    fun trendingTags() = Endpoint(listOf("tags", "trending"), Page.serializer(TrendingTag.serializer()))

    fun series(id: String) = Endpoint(listOf("series", id), SeriesDetail.serializer())

    fun episode(id: String) = Endpoint(listOf("episodes", id), Episode.serializer())

    fun playback(id: String) = Endpoint(listOf("episodes", id, "playback"), Playback.serializer())

    // 반응

    fun comments(episode: String, parent: String? = null, cursor: String? = null, limit: Int = 20) =
        Endpoint(listOf("episodes", episode, "comments"), Page.serializer(Comment.serializer()), query = listOfNotNull(parent?.let { "parentId" to it }) + paging(cursor, limit))

    fun postComment(episode: String, text: String, parent: String?) = Endpoint(
        listOf("episodes", episode, "comments"),
        Comment.serializer(),
        HttpMethod.Post,
        body = buildJsonObject {
            put("body", text)
            if (parent != null) put("parentId", parent)
        },
    )

    fun deleteComment(id: String) = Endpoint<Unit>(listOf("comments", id), null, HttpMethod.Delete)

    fun report(target: ReportTarget, reason: ReportReason) = Endpoint<Unit>(
        listOf("reports"),
        null,
        HttpMethod.Post,
        body = buildJsonObject {
            put("target", target.kind.wire)
            put("targetId", target.id)
            put("reason", reason.wire)
        },
    )

    fun block(handle: String, on: Boolean) = Endpoint(listOf("users", handle, "block"), SocialResult.serializer(), toggle(on))

    fun like(episode: String, on: Boolean) = Endpoint(listOf("episodes", episode, "likes"), SocialResult.serializer(), toggle(on))

    fun follow(handle: String, on: Boolean) = Endpoint(listOf("users", handle, "follow"), SocialResult.serializer(), toggle(on))

    private fun toggle(on: Boolean) = if (on) HttpMethod.Put else HttpMethod.Delete

    // 소식

    fun notifications(cursor: String?) = Endpoint(listOf("notifications"), Page.serializer(InboxItem.serializer()), query = paging(cursor, limit = 30))

    fun markRead(ids: List<String>) =
        Endpoint<Unit>(listOf("notifications", "read"), null, HttpMethod.Post, body = buildJsonObject { putJsonArray("ids") { ids.forEach(::add) } })

    // 시청

    fun saveProgress(episode: String, seconds: Int, completed: Boolean) = Endpoint<Unit>(
        listOf("episodes", episode, "progress"),
        null,
        HttpMethod.Post,
        body = buildJsonObject {
            put("positionSec", maxOf(0, seconds))
            put("completed", completed)
        },
    )

    fun countView(episode: String) = Endpoint<Unit>(listOf("episodes", episode, "views"), null, HttpMethod.Post)

    fun confirmAge(episode: String) =
        Endpoint<Unit>(listOf("episodes", episode, "age-confirm"), null, HttpMethod.Post, body = buildJsonObject { put("confirmed", true) })

    // 크레딧. 서버에서 제도를 켜지 않았으면 모두 404 다.

    val rewards = Endpoint(listOf("rewards"), Rewards.serializer())

    val claimAttendance = Endpoint(listOf("rewards", "attendance"), RewardClaim.serializer(), HttpMethod.Post)

    val spinRoulette = Endpoint(listOf("rewards", "roulette"), RewardClaim.serializer(), HttpMethod.Post)

    fun unlock(episode: String) = Endpoint(listOf("episodes", episode, "unlock"), EpisodeUnlock.serializer(), HttpMethod.Post)

    /** 서버는 실제로 흐른 시간까지만 인정한다. */
    fun reportWatch(episode: String, seconds: Int, isFromHome: Boolean) = Endpoint<Unit>(
        listOf("rewards", "watch"),
        null,
        HttpMethod.Post,
        body = buildJsonObject {
            put("episodeId", episode)
            put("seconds", seconds)
            put("isFromHome", isFromHome)
        },
    )

    fun claimMission(kind: MissionKind) =
        Endpoint(listOf("rewards", "missions"), RewardClaim.serializer(), HttpMethod.Post, body = buildJsonObject { put("kind", kind.wire) })

    /** Google Play 에서 산 구독. 같은 것을 여러 번 보내도 한 번만 적힌다. */
    fun registerPlayPurchase(token: String) =
        Endpoint(listOf("membership", "google"), Rewards.serializer(), HttpMethod.Post, body = buildJsonObject { put("purchaseToken", token) })

    fun creditHistory(cursor: String?) = Endpoint(listOf("rewards", "history"), Page.serializer(CreditEntry.serializer()), query = paging(cursor, limit = 30))
}
