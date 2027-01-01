package kr.signpost.ilog.feature.quickwatch

import kr.signpost.ilog.core.model.FeedItem

/** 한 줄에 놓이는 카드들. */
data class QuickRow(val items: List<FeedItem>) {
    val id = items.joinToString("+") { it.id }

    /** 세로 작품끼리 모인 줄만 9:16 으로 크게 보여 준다. */
    val isPortrait = items.all { it.isShortForm }
}

/** 1 / 2 / 2 / 1 로 되풀이되는 편집 구도. 크기가 바뀌며 이어져 같은 카드가 줄줄이 늘어선 느낌이 없다. iPhone 앱과 같은 규칙이다. */
object RowPlanner {
    /** 너무 뒤에서 끌어오면 최신순이라는 말이 무색해지므로 앞의 몇 개 안에서만 고른다. */
    private const val REACH = 6

    /** 휴대폰은 1/2/2/1, 넓은 화면은 2/3/3/2. */
    fun pattern(isWide: Boolean) = if (isWide) listOf(2, 3, 3, 2) else listOf(1, 2, 2, 1)

    /** 여러 개를 놓는 줄에는 세로 숏폼을 먼저 모은다. [keepsOrder] 면(순위를 보여 줄 때) 차례를 바꾸지 않는다. */
    fun rows(items: List<FeedItem>, pattern: List<Int>, keepsOrder: Boolean): List<QuickRow> = buildList {
        var rest = items
        while (rest.isNotEmpty()) {
            val wanted = pattern[size % pattern.size]
            val count = minOf(wanted, rest.size)
            val picks = if (keepsOrder) rest.take(count) else pick(rest.take(maxOf(REACH, count)), count, isGroup = wanted > 1)
            add(QuickRow(picks))
            rest = rest - picks.toSet()
        }
    }

    private fun pick(near: List<FeedItem>, count: Int, isGroup: Boolean): List<FeedItem> {
        // 한 칸짜리 줄에는 가로 작품이 어울린다.
        if (!isGroup) return listOf(near.firstOrNull { !it.isShortForm } ?: near.first())
        val shorts = near.filter { it.isShortForm }
        return (if (shorts.size >= count) shorts else near).take(count)
    }
}
