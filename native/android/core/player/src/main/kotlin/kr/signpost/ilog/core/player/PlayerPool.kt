package kr.signpost.ilog.core.player

import javax.inject.Inject
import javax.inject.Singleton
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeMark
import kotlin.time.TimeSource
import kr.signpost.ilog.core.data.Connectivity
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.Playback
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints

/**
 * 곧 볼 것 같은 작품의 첫 장면을 미리 받아 둔다. 재생을 누르면 이미 준비된 재생기를 넘겨준다.
 * 넘겨준 재생기는 받은 쪽이 [PlayerEngine.release] 한다. 메인 스레드에서만 쓴다.
 */
@Singleton
class PlayerPool @Inject constructor(private val api: Api, private val factory: PlayerFactory, private val connectivity: Connectivity) {
    private var warm: PlayerEngine? = null
    private val infos = HashMap<String, Pair<Playback, TimeMark>>()
    private val asking = HashSet<String>()

    /** 화면에 보이는 카드. 재생 주소(약 0.3KB)만 미리 묻는다. */
    suspend fun hint(id: String) {
        if (connectivity.link.value.isConstrained || isFresh(id) || !asking.add(id)) return
        try {
            infos[id] = api.send(Endpoints.playback(id)) to TimeSource.Monotonic.markNow()
        } catch (_: ApiError) {
            // 미리 묻는 것뿐이다. 누르면 그때 다시 묻고, 안 되면 그때 알린다.
        } finally {
            asking.remove(id)
        }
    }

    /** 홈의 대표작처럼 누를 가능성이 가장 높은 하나만 영상까지 받아 둔다. 데이터를 아끼는 중이면 하지 않는다. */
    suspend fun prepare(ref: EpisodeRef) {
        if (warm?.ref?.id == ref.id || !connectivity.allowsPreloading) return
        hint(ref.id)
        warm?.release()
        warm = factory.make(ref).also { it.load(autoplay = false, resumeAt = factory.resumePoint(ref.id), known = takeInfo(ref.id)) }
    }

    /** 준비된 것이 있으면 그것을, 없으면 새 재생기를 준다. */
    fun engine(ref: EpisodeRef, describe: () -> EpisodeRef = { ref }): PlayerEngine {
        val ready = warm?.takeIf { it.ref.id == ref.id }
        if (ready != null) {
            warm = null
            if (ready.state.value.phase !is PlayerPhase.Failed) return ready.also { it.reporter.onWatched = factory.recorder(describe) }
            ready.release()
        }
        return factory.make(ref, describe)
    }

    /** 소리 없이 되풀이되는 훑어보기용. */
    fun preview(ref: EpisodeRef): PlayerEngine = factory.make(ref).apply {
        isPreview = true
        isLooping = true
        setMuted(true)
    }

    /** 훑어보던 영상을 그대로 넘겨, 누른 순간부터 끊김 없이 이어 보게 한다. */
    fun adopt(engine: PlayerEngine) {
        engine.isPreview = false
        engine.isLooping = false
        engine.setMuted(false)
        if (warm !== engine) warm?.release()
        warm = engine
    }

    fun start(engine: PlayerEngine) = when (engine.state.value.phase) {
        PlayerPhase.Ready, PlayerPhase.Loading -> engine.play()
        else -> engine.load(resumeAt = factory.resumePoint(engine.ref.id), known = takeInfo(engine.ref.id))
    }

    /** 메모리가 모자라거나 앱이 뒤로 갔을 때. 디코더를 쥐고 있으면 다른 앱이 영상을 틀지 못한다. */
    fun clear() {
        warm?.release()
        warm = null
        infos.clear()
    }

    private fun isFresh(id: String) = infos[id]?.let { it.second.elapsedNow() < infoLifetime } ?: false

    private fun takeInfo(id: String): Playback? = if (isFresh(id)) infos.remove(id)?.first else null

    private companion object {
        /** 이어볼 위치가 담겨 있어 오래 두면 어긋난다. */
        val infoLifetime = 120.seconds
    }
}
