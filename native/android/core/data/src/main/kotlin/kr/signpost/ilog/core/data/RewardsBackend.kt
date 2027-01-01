package kr.signpost.ilog.core.data

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.model.CreditEntry
import kr.signpost.ilog.core.model.EpisodeUnlock
import kr.signpost.ilog.core.model.MissionKind
import kr.signpost.ilog.core.model.Page
import kr.signpost.ilog.core.model.Playback
import kr.signpost.ilog.core.model.RewardClaim
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.Endpoints

/** 크레딧을 셈하는 곳. 앱에서는 늘 서버이고, 개발용 앱에서만 기기 안의 체험판으로 바꿀 수 있다. */
interface RewardsBackend {
    /** 체험판인가. 로그인하지 않아도 눌러 볼 수 있고, 화면에 연습용이라고 적는다. */
    val isDemo: Boolean

    suspend fun rewards(): Rewards

    suspend fun claimAttendance(): RewardClaim

    suspend fun spinRoulette(): RewardClaim

    suspend fun unlock(episodeId: String, title: String?): EpisodeUnlock

    suspend fun history(cursor: String?): Page<CreditEntry>

    suspend fun claimMission(kind: MissionKind): RewardClaim

    /** 실제로 본 시간을 알린다. 재생을 멈추지 않게 바로 돌아온다. */
    fun watched(episodeId: String, seconds: Double, isFromHome: Boolean)

    // 아래는 체험판에만 있다. 광고사가 붙으면 서버도 광고를 쓴다.

    /** 보상 광고를 틀 수 있는가. */
    val showsAds get() = false

    suspend fun adFinished(): RewardClaim = RewardClaim(0, rewards = rewards())

    suspend fun setVip(isOn: Boolean): Rewards = rewards()

    /** 이 회차를 어디까지 볼 수 있는지. 서버는 재생 정보에 이미 담아 준다. */
    fun access(playback: Playback): Playback = playback
}

class RewardsServer(private val api: Api, private val session: SessionStore, private val scope: CoroutineScope) : RewardsBackend {
    private val reports = WatchReports { episodeId, seconds, isFromHome -> api.send(Endpoints.reportWatch(episodeId, seconds, isFromHome)) }

    override val isDemo = false

    /** 방금 본 시간까지 셈에 들도록, 모아 둔 것을 먼저 보낸다. */
    override suspend fun rewards(): Rewards {
        reports.flush()
        return api.send(Endpoints.rewards)
    }

    override suspend fun claimMission(kind: MissionKind) = api.send(Endpoints.claimMission(kind))

    override fun watched(episodeId: String, seconds: Double, isFromHome: Boolean) {
        val viewer = session.handle.value ?: return
        scope.launch { reports.add(episodeId, seconds, isFromHome, viewer) }
    }

    override suspend fun claimAttendance() = api.send(Endpoints.claimAttendance)

    override suspend fun spinRoulette() = api.send(Endpoints.spinRoulette)

    override suspend fun unlock(episodeId: String, title: String?) = api.send(Endpoints.unlock(episodeId))

    override suspend fun history(cursor: String?) = api.send(Endpoints.creditHistory(cursor))
}
