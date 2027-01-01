package kr.signpost.ilog.core.data

import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kr.signpost.ilog.core.model.CreditEntry
import kr.signpost.ilog.core.model.EpisodeUnlock
import kr.signpost.ilog.core.model.MissionKind
import kr.signpost.ilog.core.model.Page
import kr.signpost.ilog.core.model.RewardClaim
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.ErrorCode

/** [isOff] 는 서버가 제도를 켜지 않았다는 답을 들은 것이다. 그때는 모든 작품이 그냥 열려 있다. */
data class RewardsState(val rewards: Rewards? = null, val isOff: Boolean = false, val error: ApiError? = null)

/** 크레딧에 대한 유일한 답. 보너스 탭과 작품을 여는 자리가 같은 값을 본다. */
@Singleton
class RewardsStore @Inject constructor(private val backend: RewardsBackend) {
    private val mutable = MutableStateFlow(RewardsState())
    private val unlocked = MutableStateFlow<Set<String>>(emptySet())
    private val unlocking = Mutex()

    val state: StateFlow<RewardsState> = mutable.asStateFlow()

    /** 앱을 켠 뒤로 연 회차. 다른 화면에 멈춰 있던 같은 작품도 다시 묻지 않고 이어진다. */
    val opened: StateFlow<Set<String>> = unlocked.asStateFlow()

    val isDemo get() = backend.isDemo
    val showsAds get() = backend.showsAds

    suspend fun refresh() = try {
        apply(backend.rewards())
    } catch (error: ApiError) {
        if (error.code == ErrorCode.NotFound) {
            mutable.value = RewardsState(isOff = true)
        } else {
            // 잠깐 못 받은 것이면 알고 있던 값을 그대로 둔다. 다음에 다시 받는다.
            mutable.update { it.copy(error = error) }
        }
    }

    /** 다른 사람으로 바뀌었다. 앞사람의 지갑이 잠깐이라도 보이면 안 된다. */
    fun clear() {
        mutable.value = RewardsState()
        unlocked.value = emptySet()
    }

    /** 결과를 보여 주는 움직임이 끝난 뒤에 합계를 바꿀 때 쓴다. */
    fun apply(latest: Rewards) {
        mutable.value = RewardsState(latest)
    }

    suspend fun claimAttendance(): Int = backend.claimAttendance().also { apply(it.rewards) }.points

    suspend fun claimMission(kind: MissionKind): Int = backend.claimMission(kind).also { apply(it.rewards) }.points

    suspend fun adFinished(): Int = backend.adFinished().also { apply(it.rewards) }.points

    suspend fun setVip(isOn: Boolean) = apply(backend.setVip(isOn))

    /** 어느 칸에 멈출지는 서버가 이미 정했다. 합계는 바퀴가 멈춘 뒤 [apply] 로 바꾼다. */
    suspend fun spinRoulette(): RewardClaim = backend.spinRoulette()

    /** 무료 편수를 먼저 쓰고, 없으면 크레딧으로 연다. 두 번 눌러도 한 번만 보내고, 그때는 `null` 이다. */
    suspend fun unlock(episodeId: String, title: String?): EpisodeUnlock? {
        if (!unlocking.tryLock()) return null
        try {
            val result = backend.unlock(episodeId, title)
            apply(result.rewards)
            if (result.isOpen) unlocked.update { it + episodeId }
            return result
        } finally {
            unlocking.unlock()
        }
    }

    suspend fun history(cursor: String?): Page<CreditEntry> = backend.history(cursor)
}
