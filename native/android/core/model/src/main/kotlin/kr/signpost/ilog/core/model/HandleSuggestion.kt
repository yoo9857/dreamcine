package kr.signpost.ilog.core.model

import java.text.Normalizer

/**
 * 이름에서 아이디 후보를 만든다. 서버의 `rules/handle-suggestion.ts`, iPhone 앱과 같은 답을 내야 한다.
 * 이메일 앞부분을 쓰면 메일 주소가 새어 나가므로, 어차피 공개되는 이름만 재료로 쓴다.
 */
object HandleSuggestion {
    const val MAX_LENGTH = 20
    private const val FIRST = 0xAC00
    private const val LAST = 0xD7A3

    private fun table(text: String) = text.split(' ').map { if (it == "-") "" else it }

    private val initials = table("g kk n d tt r m b pp s ss - j jj ch k t p h")
    private val vowels = table("a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i")
    private val finals = table("- k k k n n n t l k m l l l p l m p p t t ng t t k t p t")

    /** 표기법과 달리 굳어진 성씨. 세 글자 이름의 첫 글자와 '박 감독' 의 성에 쓴다. */
    private val surnames = mapOf(
        '강' to "kang", '구' to "koo", '권' to "kwon", '김' to "kim", '노' to "noh", '문' to "moon", '박' to "park", '신' to "shin", '안' to "ahn",
        '오' to "oh", '우' to "woo", '유' to "yoo", '윤' to "yoon", '이' to "lee", '임' to "lim", '정' to "jung", '조' to "cho", '최' to "choi",
    )
    private val gaps = Regex("""[^\p{L}\p{N}]+""")
    private val foreign = Regex("[^a-z0-9]")

    /** 옮길 글자가 없으면 빈 문자열이다(한자, 가나, 이모지). 그때는 서버가 아이디를 지어 준다. */
    fun make(name: String): String {
        val full = Normalizer.normalize(name, Normalizer.Form.NFC).split(gaps).map(::word).filter { it.isNotEmpty() }.joinToString("_")
        if (full.length <= MAX_LENGTH) return full
        // 낱말 중간에서 끊기지 않게, 들어가는 낱말까지만 쓴다.
        val cut = full.take(MAX_LENGTH + 1).lastIndexOf('_')
        return full.take(if (cut >= 3) cut else MAX_LENGTH)
    }

    private fun isSyllable(letter: Char) = letter.code in FIRST..LAST

    private fun word(word: String): String {
        val first = word.firstOrNull() ?: return ""
        val isKoreanName = (word.length == 1 || word.length == 3) && word.all(::isSyllable)
        return (surnames[first]?.takeIf { isKoreanName } ?: letter(first)) + word.drop(1).map(::letter).joinToString("")
    }

    private fun letter(letter: Char): String {
        if (!isSyllable(letter)) return Normalizer.normalize(letter.toString(), Normalizer.Form.NFKD).lowercase().replace(foreign, "")
        val offset = letter.code - FIRST
        return initials[offset / 588] + vowels[offset % 588 / 28] + finals[offset % 28]
    }
}
