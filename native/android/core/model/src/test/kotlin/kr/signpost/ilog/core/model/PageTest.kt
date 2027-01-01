package kr.signpost.ilog.core.model

import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class PageTest {
    private val json = Json { ignoreUnknownKeys = true }
    private val tags = Page.serializer(TrendingTag.serializer())

    @Test
    fun `깨진 항목 하나가 목록 전체를 비우지 않는다`() {
        val page = json.decodeFromString(tags, """{"items":[{"name":"sf","useCount":3},{"name":7},{"name":"drama","useCount":1}],"nextCursor":"c"}""")
        assertEquals(listOf("sf", "drama"), page.items.map { it.name })
        assertEquals(1, page.dropped)
        assertEquals("c", page.nextCursor)
    }

    @Test
    fun `전부 깨졌다면 빈 목록으로 속이지 않는다`() {
        assertThrows(Exception::class.java) { val _ = json.decodeFromString(tags, """{"items":[{"name":7}],"nextCursor":null}""") }
    }

    @Test
    fun `비어 있는 목록은 실패가 아니다`() {
        val page = json.decodeFromString(tags, """{"items":[],"nextCursor":null}""")
        assertEquals(emptyList<TrendingTag>(), page.items)
        assertEquals(null, page.nextCursor)
    }

    @Test
    fun `저장했다가 읽어도 같다`() {
        val page = Page(listOf(TrendingTag("sf", 3)), "next")
        assertEquals(page, json.decodeFromString(tags, json.encodeToString(tags, page)))
    }

    @Test
    fun `모르는 값이 와도 앱이 깨지지 않는다`() {
        assertEquals(WorkType.Other, json.decodeFromString<WorkType>("\"HOLOGRAM\""))
        assertEquals(AgeRating.Unknown, json.decodeFromString<AgeRating>("\"A21\""))
        assertEquals(BigCount(0), json.decodeFromString<BigCount>("\"?\""))
        assertEquals(BigCount(9_007_199_254_740_993), json.decodeFromString<BigCount>("\"9007199254740993\""))
    }

    @Test
    fun `모르는 등급은 성인에게만 보인다`() {
        assertEquals(listOf(Audience.Adult), Audience.entries.filter { it.allows(AgeRating.Unknown) })
        assertEquals(listOf(Audience.Fifteen, Audience.Adult), Audience.entries.filter { it.allows(AgeRating.Fifteen) })
        assertEquals(Audience.entries, Audience.entries.filter { it.allows(AgeRating.All) })
    }
}
