package kr.signpost.ilog.core.player

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.SessionStore
import kr.signpost.ilog.core.data.Trace
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoint
import kr.signpost.ilog.core.network.Endpoints

data class Watched(val position: Int, val duration: Int, val isCompleted: Boolean)

/** 서버에 시청을 알릴지. 개발용 앱으로 본 것이 실제 작품의 조회수가 되면 안 된다. */
fun interface WatchPolicy {
    fun reportsToServer(): Boolean
}

/** 실제로 본 것만 기록한다. 이 기기의 시청 기록과 서버(이어보기, 조회수)에 함께 알린다. */
internal class WatchReporter(
    private val episodeId: String,
    private val api: Api,
    private val session: SessionStore,
    private val policy: WatchPolicy,
    private val scope: CoroutineScope,
) {
    var onWatched: (Watched) -> Unit = {}

    /** 홈에서 연 작품인가. 홈에서 보는 보너스를 셀 때 쓴다. */
    var isFromHome = false

    /** 활동 합계에 더할, 새로 본 시간(초)과 끝까지 봤는지. */
    var onActivity: (Double, Boolean) -> Unit = { _, _ -> }

    /** 훑어보기의 소리 없는 재생은 본 것으로 치지 않는다. */
    var isPaused = false
    private val meter = WatchMeter()

    /** 미리 받아 두기만 한 영상은 이어볼 위치에 멈춰 있어도 본 것이 아니다. */
    private var hasWatched = false

    fun tick(position: Double, duration: Int, isPlaying: Boolean) {
        if (isPaused) return
        if (isPlaying) hasWatched = true
        meter.tick(position, isPlaying).forEach { send(it, duration) }
    }

    fun save(position: Double, duration: Int) {
        if (isPaused || !hasWatched) return
        onActivity(meter.takeWatched(), false)
        meter.flush(position)?.let { send(it, duration) }
    }

    fun finish(duration: Int) {
        if (isPaused) return
        onWatched(Watched(duration, duration, isCompleted = true))
        onActivity(meter.takeWatched(), true)
        if (session.handle.value != null) deliver(Endpoints.saveProgress(episodeId, duration, completed = true))
    }

    private fun send(event: WatchMeter.Event, duration: Int) {
        when (event) {
            WatchMeter.Event.CountView -> deliver(Endpoints.countView(episodeId))
            is WatchMeter.Event.Save -> {
                onWatched(Watched(event.seconds, duration, isCompleted = false))
                onActivity(meter.takeWatched(), false)
                if (session.handle.value != null) deliver(Endpoints.saveProgress(episodeId, event.seconds, completed = false))
            }
        }
    }

    /** 화면이 사라진 뒤에도 마지막 위치는 보낸다. 기록 실패가 감상을 방해하면 안 되므로 알리지 않는다. */
    private fun deliver(endpoint: Endpoint<Unit>) {
        if (!policy.reportsToServer()) return
        scope.launch {
            try {
                api.send(endpoint)
            } catch (error: ApiError) {
                Trace.note("player", "시청 기록 전송 보류: ${error.javaClass.simpleName}")
            }
        }
    }
}
