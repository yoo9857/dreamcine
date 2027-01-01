package kr.signpost.ilog.core.data

import kotlin.time.Clock
import kotlin.time.Duration.Companion.days
import kotlin.time.Instant
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.Genre
import kr.signpost.ilog.core.model.WorkType

data class Recommendation(
    /** 화면에서의 자리. 같은 자리에서 다른 회차로 바꿔도 변하지 않는다. */
    val id: String,
    val item: FeedItem,
    /** 왜 이 작품이 나왔는지 알려 준다. 이유를 모르는 추천은 믿기 어렵다. */
    val reason: String,
)

/** 취향을 아는 데 쓰는 것. 모두 이 기기에 있는 기록이고 밖으로 보내지 않는다. */
data class Taste(
    val following: Set<String> = emptySet(),
    val likedCreators: Set<String> = emptySet(),
    val history: List<HistoryEntry> = emptyList(),
    /** 설문에서 고른 장르에 드는 작품과, 고른 형식. */
    val genreWorks: Map<String, Genre> = emptyMap(),
    val formats: Set<WorkType> = emptySet(),
)

/** 인기 순서를 바탕으로 취향을 얹는다. 순수한 계산이라 같은 입력이면 늘 같은 순서가 나온다. iPhone 앱과 같은 셈이다. */
object Recommender {
    const val FOLLOWING = "팔로우한 크리에이터"
    private const val REPEAT_PENALTY = 2.0
    private val fresh = 14.days

    private data class Scored(val item: FeedItem, val score: Double, val reason: String)

    fun rank(items: List<FeedItem>, taste: Taste, now: Instant = Clock.System.now()): List<Recommendation> {
        val watched = taste.history.associateBy { it.episodeId }
        val enjoyed = taste.history.filter(::enjoyed).mapNotNullTo(taste.likedCreators.toMutableSet()) { it.creator?.handle }
        val formats = items.filter { item -> watched[item.id]?.let(::enjoyed) ?: false }.map { it.workType }
        val pool = items.mapIndexedTo(mutableListOf()) { index, item ->
            score(item, 1.5 * (1 - index.toDouble() / items.size), taste, enjoyed, formats, watched[item.id], now)
        }
        // 같은 크리에이터가 잇따라 나오지 않게 하나씩 고른다.
        return buildList {
            while (pool.isNotEmpty()) {
                val previous = lastOrNull()?.item?.creator?.handle
                val best = pool.maxBy { it.score - if (it.item.creator.handle == previous) REPEAT_PENALTY else 0.0 }
                pool.remove(best)
                add(Recommendation(best.item.id, best.item, best.reason))
            }
        }
    }

    private fun enjoyed(entry: HistoryEntry) = entry.isCompleted || entry.progress > 0.5f

    private fun score(item: FeedItem, popularity: Double, taste: Taste, enjoyed: Set<String>, formats: List<WorkType>, seen: HistoryEntry?, now: Instant): Scored {
        val parts = buildList {
            add("지금 인기" to popularity)
            if (item.creator.handle in taste.following) add(FOLLOWING to 4.0)
            taste.genreWorks[item.id]?.let { add("좋아하는 ${it.label}" to 3.5) }
            if (item.creator.handle in enjoyed) add("즐겨 본 ${item.creator.displayName}의 작품" to 2.5)
            val format = "자주 보는 ${item.workType.label}"
            if (item.workType in taste.formats || (item.isShortForm && WorkType.ShortForm in taste.formats)) {
                add(format to 2.0)
            } else if (formats.isNotEmpty()) {
                val share = formats.count { it == item.workType }.toDouble() / formats.size
                if (share > 0) add(format to 2 * share)
            }
            if (now - item.publishedAt < fresh) add("새로 올라온 작품" to 1.5)
        }
        // 끝까지 본 것은 뒤로 보낸다. 작품이 적을 때도 화면이 비지 않도록 빼지는 않는다.
        val penalty = if (seen == null) 0.0 else if (seen.isCompleted) 6.0 else 1.0
        return Scored(item, parts.sumOf { it.second } - penalty, parts.maxBy { it.second }.first)
    }
}
