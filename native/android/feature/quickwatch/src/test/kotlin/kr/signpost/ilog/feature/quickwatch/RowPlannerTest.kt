package kr.signpost.ilog.feature.quickwatch

import kotlin.time.Instant
import kr.signpost.ilog.core.model.AgeRating
import kr.signpost.ilog.core.model.BigCount
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.core.model.SeriesRef
import kr.signpost.ilog.core.model.WorkType
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class RowPlannerTest {
    /** "w1" 은 가로, "s1" 은 세로 작품. */
    private fun works(vararg ids: String) = ids.map {
        FeedItem(
            it, it, ageRating = AgeRating.All, viewCount = BigCount(0), likeCount = 0, publishedAt = Instant.DISTANT_PAST,
            series = SeriesRef(it, it, it, if (it.startsWith("s")) WorkType.ShortForm else WorkType.Film), creator = PublicUser("a", "A"), isLiked = false,
        )
    }

    private fun plan(items: List<FeedItem>, keepsOrder: Boolean = false, isWide: Boolean = false) =
        RowPlanner.rows(items, RowPlanner.pattern(isWide), keepsOrder).map { row -> row.items.map { it.id } }

    @Test
    fun `한 개, 두 개, 두 개, 한 개로 되풀이된다`() =
        assertEquals(listOf(1, 2, 2, 1, 1, 1), plan(works("w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8")).map { it.size })

    @Test
    fun `큰 자리에는 가로를, 나란한 자리에는 세로를 놓는다`() =
        assertEquals(listOf(listOf("w1"), listOf("s1", "s2"), listOf("w2")), plan(works("s1", "w1", "s2", "w2")))

    @Test
    fun `순위를 보여 줄 때는 차례를 바꾸지 않는다`() =
        assertEquals(listOf(listOf("s1"), listOf("w1", "s2"), listOf("w2")), plan(works("s1", "w1", "s2", "w2"), keepsOrder = true))

    @Test
    fun `아무것도 빠지거나 겹치지 않는다`() {
        val items = works("w1", "s1", "s2", "w2", "s3", "w3", "w4", "s4", "w5", "s5", "w6")
        for (isWide in listOf(false, true)) {
            val shown = plan(items, isWide = isWide).flatten()
            assertEquals(items.size, shown.size)
            assertTrue(shown.containsAll(items.map { it.id }))
        }
    }
}
