package kr.signpost.ilog.core.player

/** 재생 위치 신호를 "무엇을 서버에 보낼지" 로 바꾸는 순수 규칙. 웹의 `use-watch-progress.ts`, iPhone 앱의 `WatchMeter` 와 같다. */
class WatchMeter {
    sealed interface Event {
        data object CountView : Event

        data class Save(val seconds: Int) : Event
    }

    private var last: Double? = null
    private var watched = 0.0
    private var sinceSave = 0.0
    private var counted = false
    private var savedSecond: Int? = null
    private var taken = 0.0

    fun tick(position: Double, isPlaying: Boolean): List<Event> {
        val before = last
        last = position
        // 탐색으로 건너뛴 구간은 본 시간이 아니다. 배속 재생을 감안해 2초까지는 인정한다.
        val step = if (before == null) 0.0 else position - before
        if (!isPlaying || step <= 0 || step > LONGEST_STEP) return emptyList()
        watched += step
        sinceSave += step
        return buildList {
            if (!counted && watched >= VIEW_THRESHOLD) {
                counted = true
                add(Event.CountView)
            }
            if (sinceSave >= SAVE_INTERVAL) flush(position)?.let(::add)
        }
    }

    /** 멈춤, 화면 이탈, 백그라운드 진입 때 부른다. 바뀐 것이 없으면 보내지 않는다. */
    fun flush(position: Double): Event.Save? {
        val second = position.toInt()
        if (second <= 0 || second == savedSecond) return null
        savedSecond = second
        sinceSave = 0.0
        return Event.Save(second)
    }

    /** 지난번에 물은 뒤로 실제로 본 시간(초). 활동 합계에 더한다. */
    fun takeWatched(): Double = (watched - taken).also { taken = watched }

    companion object {
        /** 누적 30초를 실제로 봐야 조회수 1회. (LIMITS.VIEW_COUNT_MIN_WATCH_S) */
        const val VIEW_THRESHOLD = 30.0

        /** 서버 한도는 1분에 10번이다. */
        const val SAVE_INTERVAL = 15.0
        private const val LONGEST_STEP = 2.0
    }
}
