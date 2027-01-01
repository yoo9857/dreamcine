package kr.signpost.ilog.core.model

import kotlinx.serialization.DeserializationStrategy
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonContentPolymorphicSerializer
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

enum class SearchKind(override val wire: String, val label: String) : Wire {
    Episode("episode", "영상"),
    Series("series", "시리즈"),
    User("user", "크리에이터"),
}

@Serializable(SearchResultSerializer::class)
sealed interface SearchResult {
    val id: String
    val owner: String

    /**
     * 제휴사(Higgsfield) 작품은 DB 가 아니라 웹 코드에 있어 앱용 재생 API 가 없다. 웹 페이지로 연다.
     * 정본: apps/web/src/content/higgsfield.ts
     */
    val partnerPath: String?

    @Serializable
    @SerialName("series")
    data class SeriesHit(@SerialName("id") val seriesId: String, val title: String, val posterUrl: String? = null, val creator: PublicUser) : SearchResult {
        override val id get() = "s-$seriesId"
        override val owner get() = creator.handle
        override val partnerPath get() = if (seriesId.startsWith("higgsfield:")) "watch/higgsfield/${seriesId.removePrefix("higgsfield:")}" else null
    }

    @Serializable
    @SerialName("episode")
    data class EpisodeHit(val episode: FeedItem) : SearchResult {
        override val id get() = "e-${episode.id}"
        override val owner get() = episode.creator.handle
        override val partnerPath get() = if (episode.id.startsWith("higgsfield/")) "watch/${episode.id}" else null
    }

    @Serializable
    @SerialName("user")
    data class UserHit(
        val handle: String,
        val displayName: String,
        val avatarUrl: String? = null,
        val followerCount: Int,
    ) : SearchResult {
        val user get() = PublicUser(handle, displayName, avatarUrl)
        override val id get() = "u-$handle"
        override val owner get() = handle
        override val partnerPath get() = if (handle == "higgsfield") "u/higgsfield" else null
    }
}

internal object SearchResultSerializer : JsonContentPolymorphicSerializer<SearchResult>(SearchResult::class) {
    override fun selectDeserializer(element: JsonElement): DeserializationStrategy<SearchResult> =
        when (val type = element.jsonObject["type"]?.jsonPrimitive?.content) {
            "series" -> SearchResult.SeriesHit.serializer()
            "episode" -> SearchResult.EpisodeHit.serializer()
            "user" -> SearchResult.UserHit.serializer()
            else -> throw SerializationException("모르는 결과 $type")
        }
}
