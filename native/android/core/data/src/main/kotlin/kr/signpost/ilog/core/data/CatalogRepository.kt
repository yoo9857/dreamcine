package kr.signpost.ilog.core.data

import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.Genre
import kr.signpost.ilog.core.model.Page
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.core.network.FeedKind

/** 작품 목록을 받는 곳. 받은 작품의 좋아요와 인기 순위는 늘 [EngagementStore] 에 알린다. */
@Singleton
class CatalogRepository @Inject constructor(private val api: Api, private val engagement: EngagementStore) {
    fun feed(kind: FeedKind) = PagedList(FeedItem::id, engagement::note) { cursor -> page(kind, cursor) }

    fun tag(name: String) = PagedList(FeedItem::id, engagement::note) { api.send(Endpoints.tag(name, it)) }

    suspend fun popular(): List<FeedItem> = page(FeedKind.Popular, null).items.also(engagement::note)

    private suspend fun page(kind: FeedKind, cursor: String?): Page<FeedItem> {
        val page = api.send(Endpoints.feed(kind, cursor))
        if (kind == FeedKind.Popular && cursor == null) engagement.notePopular(page.items)
        return page
    }

    /** 좋아요한 작품. 목록 API 가 아직 없어 최신 피드에서 고른다. */
    fun liked() = scan { it.isLiked }

    /** 크리에이터별 작품 목록 API 가 아직 없어 최신 피드를 걸러 쓴다. 한 번에 다섯 쪽까지만 뒤져 서버와 배터리를 아낀다. */
    fun worksOf(handle: String) = scan { it.creator.handle == handle }

    private fun scan(isWanted: (FeedItem) -> Boolean) = PagedList(FeedItem::id, engagement::note) { start ->
        var cursor = start
        var found = emptyList<FeedItem>()
        for (turn in 0 until SCAN_PAGES) {
            val page = api.send(Endpoints.feed(FeedKind.Latest, cursor, limit = 50))
            found = page.items.filter(isWanted)
            cursor = page.nextCursor
            if (found.isNotEmpty() || cursor == null) break
        }
        Page(found, cursor)
    }

    /** 고른 장르에 해당하는 작품을 찾는다. 태그 하나가 실패해도 나머지로 추천한다. */
    suspend fun worksIn(genres: Set<Genre>): Map<String, Genre> = coroutineScope {
        genres.sorted().flatMap { genre -> genre.tags.map { genre to it } }
            .map { (genre, tag) -> async { idsOf(tag).map { it to genre } } }
            .awaitAll().flatten().asReversed().toMap()
    }

    private suspend fun idsOf(tag: String): List<String> = try {
        api.send(Endpoints.tag(tag)).items.map { it.id }
    } catch (_: ApiError) {
        emptyList()
    }

    private companion object {
        const val SCAN_PAGES = 5
    }
}
