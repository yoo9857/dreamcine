package kr.signpost.ilog.core.data

import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kr.signpost.ilog.core.network.ApiError

/**
 * 본 시간을 모아 두었다가 알린다. 재생기는 15초마다 말하고, 서버는 1분에 12번까지 듣는다.
 * 끊겨서 보내지 못한 것은 남겨 두었다가 다음에 함께 보낸다.
 */
internal class WatchReports(private val send: suspend (episodeId: String, seconds: Int, isFromHome: Boolean) -> Unit) {
    private data class Key(val episodeId: String, val isFromHome: Boolean)

    private val waiting = linkedMapOf<Key, Double>()
    private val lock = Mutex()
    private var viewer: String? = null

    suspend fun add(episodeId: String, seconds: Double, isFromHome: Boolean, by: String) {
        val total = lock.withLock {
            // 앞사람이 본 시간을 뒷사람의 것으로 보내지 않는다.
            if (viewer != by) waiting.clear()
            viewer = by
            waiting.merge(Key(episodeId, isFromHome), seconds, Double::plus)
            waiting.values.sum()
        }
        if (total >= ENOUGH) flush()
    }

    suspend fun flush() = lock.withLock {
        for (key in waiting.keys.toList()) {
            // 한 번에 받는 시간에 한도가 있다. 1초가 안 되는 나머지는 다음으로 넘긴다.
            while ((waiting[key] ?: 0.0) >= 1) {
                val part = minOf(MOST, (waiting[key] ?: 0.0).toInt())
                try {
                    send(key.episodeId, part, key.isFromHome)
                } catch (error: ApiError) {
                    if (error.isTransient) return@withLock
                    // 받아 주지 않는 것(내려간 작품, 꺼진 제도)을 들고 있으면 뒤의 것까지 막힌다.
                    waiting.remove(key)
                    break
                }
                waiting.computeIfPresent(key) { _, left -> left - part }
            }
            waiting.computeIfPresent(key) { _, left -> left.takeIf { it > 0 } }
        }
    }

    private companion object {
        const val ENOUGH = 30.0

        /** 서버의 `WATCH_REPORT_MAX_SEC`. `:checks` 가 같은지 본다. */
        const val MOST = 90
    }
}
