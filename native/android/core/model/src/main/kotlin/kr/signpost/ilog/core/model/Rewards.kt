package kr.signpost.ilog.core.model

import kotlin.time.Clock
import kotlin.time.Duration.Companion.days
import kotlin.time.Instant
import kotlinx.serialization.Serializable

/**
 * 크레딧 지갑. 숫자와 규칙은 서버가 정하고 앱은 그리기만 한다. (packages/core rewards.schema.ts)
 * 서버와 iPhone 앱이 "포인트" 라고 부르는 것을 안드로이드 앱의 화면에서는 "크레딧" 이라고 부른다.
 */
@Serializable
data class Rewards(
    val balance: Int,
    val freeEpisodesLeft: Int,
    val episodeCost: Int,
    val attendance: Attendance,
    val roulette: Roulette,
    val vip: VipStatus,
    val ads: AdMission? = null,
    /** 아래는 T22 에서 생겼다. 옛 서버는 보내지 않고, 그때는 화면에도 나오지 않는다. */
    val missions: List<Mission> = emptyList(),
    val boost: Boost? = null,
    val stores: OpenStores? = null,
    /** 오늘 받은 것의 합. 쓴 것은 빼지 않는다. 옛 서버는 보내지 않는다. */
    val earnedToday: Int? = null,
    /** 구매에 함께 적는 값. 서버가 누구의 구매인지 이것으로 안다. 사람을 알아볼 수 있는 정보가 아니다. */
    val storeAccountToken: String? = null,
) {
    /** 누르기만 하면 받는 것이 있는가. */
    val hasToClaim get() = !attendance.claimedToday || missions.any { it.isDone && !it.isClaimed }

    /** 신규 보너스 기간이면 곱한 값. [daysAhead] 는 며칠 뒤에 받을 것인지다. */
    fun worth(points: Int, daysAhead: Int = 0, now: Instant = Clock.System.now()) =
        if (boost != null && now + daysAhead.days < boost.endsAt) points * boost.multiplier else points

    /** 지금 볼 수 있는 편수. 무료 편수와, 크레딧으로 열 수 있는 편수를 더한 것이다. */
    val openable get() = freeEpisodesLeft + balance / maxOf(1, episodeCost)

    /** 크레딧으로 한 편을 더 열기까지 모자란 만큼. */
    val toNextEpisode get() = episodeCost - balance % maxOf(1, episodeCost)
}

@Serializable
data class Attendance(
    val points: List<Int>,
    /** 이번 판에서 채운 날 수. */
    val streakDay: Int,
    val claimedToday: Boolean,
) {
    /** 다음에 출석하면 받을 크레딧. 판을 다 채웠으면 첫날 것이다. */
    val next get() = points.getOrNull(streakDay) ?: points.firstOrNull() ?: 0
}

@Serializable
data class Roulette(val slots: List<Slot>, val spunToday: Boolean) {
    /** [percent] 는 당첨 확률이고, 화면에 그대로 보여 준다. */
    @Serializable
    data class Slot(val points: Int, val percent: Int)
}

@Serializable
data class VipStatus(val isActive: Boolean, val expiresAt: Instant? = null, val willRenew: Boolean = false, val store: StoreKind? = null)

/** 구독을 산 곳. 관리와 해지는 그 스토어에서만 할 수 있다. */
@Serializable(StoreKind.Serializer::class)
enum class StoreKind(override val wire: String) : Wire {
    AppStore("APP_STORE"),
    PlayStore("PLAY_STORE"),
    Unknown(""),
    ;

    internal object Serializer : OpenEnumSerializer<StoreKind>(entries, Unknown)
}

/** 서버가 결제를 확인해 줄 수 있는 스토어. 확인하지 못하는 곳에서는 팔지 않는다. */
@Serializable
data class OpenStores(val playStore: Boolean = false)

@Serializable
data class AdMission(val isAvailable: Boolean, val points: Int, val watchedToday: Int, val dailyMax: Int) {
    val hasLeft get() = watchedToday < dailyMax
}

/** 새로 가입한 사람에게 정한 기간 동안 출석과 시청 보너스를 곱해 준다. */
@Serializable
data class Boost(val multiplier: Int, val endsAt: Instant) {
    fun daysLeft(now: Instant = Clock.System.now()) = maxOf(0, ((endsAt - now).inWholeMinutes + 1_439) / 1_440).toInt()
}

/** 해내면 받는 보너스 하나. [progress] 와 [goal] 은 분, 켜고 끄는 것은 0 과 1 이다. */
@Serializable
data class Mission(val kind: MissionKind, val points: Int, val progress: Int, val goal: Int, val isClaimed: Boolean) {
    val isDone get() = progress >= goal
}

@Serializable(MissionKind.Serializer::class)
enum class MissionKind(override val wire: String) : Wire {
    WatchToday("WATCH_30_MIN"),
    HomeDrama("HOME_DRAMA_5_MIN"),
    Notifications("NOTIFICATIONS_ON"),
    Unknown(""),
    ;

    internal object Serializer : OpenEnumSerializer<MissionKind>(entries, Unknown)
}

/** 출석과 룰렛의 결과. 오늘 이미 받았으면 [points] 가 0 이다. */
@Serializable
data class RewardClaim(val points: Int, val slotIndex: Int? = null, val rewards: Rewards)

@Serializable
data class EpisodeUnlock(val isOpen: Boolean, val spent: Spent, val rewards: Rewards) {
    @Serializable(Spent.Serializer::class)
    enum class Spent(override val wire: String) : Wire {
        None("NONE"),
        Free("FREE"),
        Credits("POINTS"),
        ;

        internal object Serializer : OpenEnumSerializer<Spent>(entries, None)
    }
}

/** 크레딧이 들어오고 나간 한 줄. 쓴 것은 [amount] 가 음수다. */
@Serializable
data class CreditEntry(val id: String, val kind: CreditKind, val amount: Int, val createdAt: Instant, val episode: Work? = null) {
    @Serializable
    data class Work(val id: String, val title: String)
}

@Serializable(CreditKind.Serializer::class)
enum class CreditKind(override val wire: String) : Wire {
    Attendance("ATTENDANCE"),
    Roulette("ROULETTE"),
    Ad("AD_REWARD"),
    Unlock("EPISODE_UNLOCK"),

    /** 시청과 알림 보너스. */
    Mission("MISSION"),
    Unknown(""),
    ;

    internal object Serializer : OpenEnumSerializer<CreditKind>(entries, Unknown)
}
