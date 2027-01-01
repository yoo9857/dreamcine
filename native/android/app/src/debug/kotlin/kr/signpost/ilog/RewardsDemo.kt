package kr.signpost.ilog

import android.content.SharedPreferences
import androidx.core.content.edit
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID
import kotlin.random.Random
import kotlin.time.Clock
import kotlin.time.toJavaInstant
import kotlin.time.toKotlinInstant
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kr.signpost.ilog.core.data.RewardsBackend
import kr.signpost.ilog.core.model.AdMission
import kr.signpost.ilog.core.model.Attendance
import kr.signpost.ilog.core.model.Boost
import kr.signpost.ilog.core.model.CreditEntry
import kr.signpost.ilog.core.model.CreditKind
import kr.signpost.ilog.core.model.EpisodeUnlock
import kr.signpost.ilog.core.model.Mission
import kr.signpost.ilog.core.model.MissionKind
import kr.signpost.ilog.core.model.Page
import kr.signpost.ilog.core.model.Playback
import kr.signpost.ilog.core.model.PlaybackAccess
import kr.signpost.ilog.core.model.RewardClaim
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.core.model.Roulette
import kr.signpost.ilog.core.model.VipStatus

/**
 * 이 기기에서만 쌓이는 연습용 크레딧. 출시용 앱에는 들어가지 않는다.
 * 규칙은 `packages/core/src/rules/rewards.ts` 와 같고 `:checks` 가 지킨다. 시작 값만 한 바퀴를 바로 돌아볼 수 있게 정했다.
 */
internal class RewardsDemo(private val saved: SharedPreferences) : RewardsBackend {
    @Serializable
    private data class State(
        val balance: Int = 70,
        val freeLeft: Int = 2,
        val streak: Int = 2,
        val attendedOn: String = today().minusDays(1).toString(),
        val spunOn: String = "",
        val opened: Set<String> = emptySet(),
        /** 처음 켠 날. 기본값은 저장되지 않으므로 비워 두고 켤 때 채운다. */
        val startedOn: String = "",
        /** 아래 시청 시간, 광고, 받은 보너스는 이 날의 것이다. 날이 바뀌면 새로 센다. */
        val day: String = "",
        val watched: Double = 0.0,
        val watchedFromHome: Double = 0.0,
        val adsWatched: Int = 0,
        val claimed: Set<MissionKind> = emptySet(),
        val hasNotificationBonus: Boolean = false,
        val isVip: Boolean = false,
        val history: List<CreditEntry> = emptyList(),
    )

    private val lock = Mutex()
    private var state = saved.getString(KEY, null)?.let { text -> runCatching { json.decodeFromString<State>(text) }.getOrNull() } ?: State()

    init {
        if (state.startedOn.isEmpty()) keep(state.copy(startedOn = today().toString()))
    }

    override val isDemo = true
    override val showsAds = true

    override suspend fun rewards() = lock.withLock { wallet() }

    override suspend fun claimAttendance() = lock.withLock {
        val board = board()
        if (board.claimedToday) return@withLock RewardClaim(0, rewards = wallet())
        val points = wallet().worth(board.next)
        keep(state.copy(streak = board.streakDay + 1, attendedOn = today().toString()).plus(points, CreditKind.Attendance))
        RewardClaim(points, rewards = wallet())
    }

    override suspend fun spinRoulette() = lock.withLock {
        if (state.spunOn == today().toString()) return@withLock RewardClaim(0, rewards = wallet())
        var roll = Random.nextInt(100)
        val index = SLOTS.indexOfFirst { slot -> (roll < slot.percent).also { roll -= slot.percent } }
        keep(state.copy(spunOn = today().toString()).plus(SLOTS[index].points, CreditKind.Roulette))
        RewardClaim(SLOTS[index].points, index, wallet())
    }

    override suspend fun claimMission(kind: MissionKind) = lock.withLock {
        val now = todays()
        val mission = missions(now).firstOrNull { it.kind == kind && !it.isClaimed }
        if (mission == null || (!mission.isDone && kind != MissionKind.Notifications)) return@withLock RewardClaim(0, rewards = wallet())
        val points = if (kind == MissionKind.Notifications) mission.points else wallet().worth(mission.points)
        val next = if (kind == MissionKind.Notifications) now.copy(hasNotificationBonus = true) else now.copy(claimed = now.claimed + kind)
        keep(next.plus(points, CreditKind.Mission))
        RewardClaim(points, rewards = wallet())
    }

    override suspend fun adFinished() = lock.withLock {
        val now = todays()
        if (now.adsWatched >= AD_DAILY_MAX) return@withLock RewardClaim(0, rewards = wallet())
        keep(now.copy(adsWatched = now.adsWatched + 1).plus(AD_POINTS, CreditKind.Ad))
        RewardClaim(AD_POINTS, rewards = wallet())
    }

    override suspend fun setVip(isOn: Boolean) = lock.withLock {
        keep(state.copy(isVip = isOn))
        wallet()
    }

    override fun watched(episodeId: String, seconds: Double, isFromHome: Boolean) {
        val now = todays()
        keep(now.copy(watched = now.watched + seconds, watchedFromHome = now.watchedFromHome + if (isFromHome) seconds else 0.0))
    }

    override suspend fun unlock(episodeId: String, title: String?) = lock.withLock {
        val open = state.copy(opened = state.opened + episodeId)
        val spent = when {
            state.isVip || episodeId in state.opened -> EpisodeUnlock.Spent.None
            state.freeLeft > 0 -> EpisodeUnlock.Spent.Free.also { keep(open.copy(freeLeft = state.freeLeft - 1)) }
            state.balance >= EPISODE_COST -> EpisodeUnlock.Spent.Credits.also { keep(open.plus(-EPISODE_COST, CreditKind.Unlock, CreditEntry.Work(episodeId, title ?: "작품"))) }
            else -> return@withLock EpisodeUnlock(isOpen = false, EpisodeUnlock.Spent.None, wallet())
        }
        EpisodeUnlock(isOpen = true, spent, wallet())
    }

    override suspend fun history(cursor: String?) = lock.withLock { Page(state.history) }

    override fun access(playback: Playback): Playback {
        val isOpen = state.isVip || playback.episodeId in state.opened
        val preview = if (isOpen) null else minOf(60, maxOf(5, playback.durationSec * 3 / 10))
        return playback.copy(access = PlaybackAccess(isOpen, preview, if (state.isVip) null else FREE_MAX_QUALITY, canDownload = state.isVip))
    }

    private fun wallet(): Rewards {
        val now = todays()
        val ends = LocalDate.parse(state.startedOn).plusDays(BOOST_DAYS).atStartOfDay(KOREA).toInstant().toKotlinInstant()
        return Rewards(
            state.balance,
            state.freeLeft,
            EPISODE_COST,
            board(),
            Roulette(SLOTS, state.spunOn == today().toString()),
            VipStatus(state.isVip),
            AdMission(isAvailable = true, AD_POINTS, now.adsWatched, AD_DAILY_MAX),
            missions(now),
            Boost(2, ends).takeIf { it.endsAt > Clock.System.now() },
            earnedToday = state.history.filter { it.amount > 0 && it.createdAt.toJavaInstant().atZone(KOREA).toLocalDate() == today() }.sumOf { it.amount },
        )
    }

    private fun missions(now: State) = listOf(
        Mission(MissionKind.WatchToday, 30, (now.watched / 60).toInt().coerceAtMost(30), 30, MissionKind.WatchToday in now.claimed),
        Mission(MissionKind.HomeDrama, 10, (now.watchedFromHome / 60).toInt().coerceAtMost(5), 5, MissionKind.HomeDrama in now.claimed),
        Mission(MissionKind.Notifications, 50, if (now.hasNotificationBonus) 1 else 0, 1, now.hasNotificationBonus),
    )

    private fun todays() = if (state.day == today().toString()) state else state.copy(day = today().toString(), watched = 0.0, watchedFromHome = 0.0, adsWatched = 0, claimed = emptySet())

    /** 하루라도 빠졌거나 판을 다 채웠으면 처음부터다. */
    private fun board(): Attendance {
        val isClaimed = state.attendedOn == today().toString()
        val continues = isClaimed || (state.attendedOn == today().minusDays(1).toString() && state.streak < ATTENDANCE_POINTS.size)
        return Attendance(ATTENDANCE_POINTS, if (continues) state.streak else 0, isClaimed)
    }

    private fun State.plus(amount: Int, kind: CreditKind, work: CreditEntry.Work? = null) =
        copy(balance = balance + amount, history = listOf(CreditEntry(UUID.randomUUID().toString(), kind, amount, Clock.System.now(), work)) + history)

    private fun keep(next: State) {
        state = next
        saved.edit { putString(KEY, json.encodeToString(next)) }
    }

    private companion object {
        const val KEY = "state"
        const val EPISODE_COST = 100
        const val FREE_MAX_QUALITY = 720
        const val AD_POINTS = 50
        const val AD_DAILY_MAX = 10
        const val BOOST_DAYS = 14L
        val KOREA: ZoneId = ZoneId.of("Asia/Seoul")
        val ATTENDANCE_POINTS = listOf(10, 10, 20, 20, 30, 30, 100)
        val SLOTS = listOf(10 to 40, 50 to 10, 20 to 30, 100 to 4, 30 to 15, 300 to 1).map { (points, percent) -> Roulette.Slot(points, percent) }
        val json = Json { ignoreUnknownKeys = true }

        /** 보상의 하루는 서버와 같이 한국 시간 0시에 바뀐다. */
        fun today(): LocalDate = LocalDate.now(KOREA)
    }
}
