package kr.signpost.ilog.core.model

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** 서버의 `handle-suggestion.test.ts` 와 같은 답을 내는지 본다. */
class HandleSuggestionTest {
    @Test
    fun `이름을 로마자 아이디로 옮긴다`() {
        mapOf(
            "오하늘" to "ohhaneul",
            "김지원" to "kimjiwon",
            "박 감독" to "park_gamdok",
            "별빛" to "byeolbit",
            "오하늘 스튜디오" to "ohhaneul_seutyudio",
            "Jane Doe" to "jane_doe",
            "Café Noir 7" to "cafe_noir_7",
            "AI하는 사람" to "aihaneun_saram",
        ).forEach { (name, handle) -> assertEquals(name, handle, HandleSuggestion.make(name)) }
    }

    @Test
    fun `옮길 글자가 없으면 서버에 맡긴다`() {
        listOf("山田 花子", "🎬🎬", "  ").forEach { assertEquals("", HandleSuggestion.make(it)) }
    }

    @Test
    fun `길면 낱말 단위로 자른다`() {
        assertEquals("midnight_cinema", HandleSuggestion.make("Midnight Cinema Collective"))
        assertEquals(HandleSuggestion.MAX_LENGTH, HandleSuggestion.make("a".repeat(40)).length)
    }

    @Test
    fun `한글은 어느 음절이든 쓸 수 있는 글자로만 바뀐다`() {
        val plain = Regex("[a-z]+")
        assertTrue(('가'..'힣').all { plain.matches(HandleSuggestion.make(it.toString())) })
    }
}
