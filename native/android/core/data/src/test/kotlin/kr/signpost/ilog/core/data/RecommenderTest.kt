package kr.signpost.ilog.core.data

import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.Genre
import kr.signpost.ilog.core.model.WorkType
import org.junit.Assert.assertEquals
import org.junit.Test

class RecommenderTest {
    private fun order(taste: Taste, vararg items: FeedItem) = Recommender.rank(items.toList(), taste, now).map { it.id }

    private fun watched(id: String, isCompleted: Boolean) = HistoryEntry(id, id, position = 50, duration = 60, isCompleted = isCompleted, watchedAt = now)

    @Test
    fun `아무것도 모르면 인기순이다`() = assertEquals(listOf("1", "2", "3"), order(Taste(), work("1", "a"), work("2", "b"), work("3", "c")))

    @Test
    fun `같은 크리에이터가 잇따라 나오지 않는다`() = assertEquals(listOf("1", "3", "2"), order(Taste(), work("1", "a"), work("2", "a"), work("3", "b")))

    @Test
    fun `팔로우와 장르를 앞에 두고 이유를 말한다`() {
        val taste = Taste(following = setOf("b"), genreWorks = mapOf("3" to Genre.Sf))
        val ranked = Recommender.rank(listOf(work("1", "a"), work("2", "b"), work("3", "c")), taste, now)
        assertEquals(listOf("2", "3", "1"), ranked.map { it.id })
        assertEquals(listOf(Recommender.FOLLOWING, "좋아하는 SF", "지금 인기"), ranked.map { it.reason })
    }

    @Test
    fun `끝까지 본 것은 뒤로 가되 사라지지 않는다`() =
        assertEquals(listOf("2", "1"), order(Taste(history = listOf(watched("1", isCompleted = true))), work("1", "a"), work("2", "b")))

    @Test
    fun `고른 형식이 먼저 나온다`() =
        assertEquals(listOf("2", "1"), order(Taste(formats = setOf(WorkType.MusicVideo)), work("1", "a"), work("2", "b", WorkType.MusicVideo)))
}
