import Foundation

/// 보너스 화면이 보여 주는 모든 것. 숫자와 규칙은 서버가 정하고 앱은 그리기만 한다. (packages/core rewards.schema.ts)
struct Rewards: Codable, Equatable, Sendable {
    let balance: Int
    let freeEpisodesLeft: Int
    let episodeCost: Int
    let attendance: Attendance
    let roulette: Roulette
    let ads: AdMission
    let vip: VipStatus
    /// 시청과 알림 보너스. (T22)
    let missions: [Mission]
    /// 신규 회원에게 정한 기간 동안 출석과 시청 보너스를 곱해 준다.
    let boost: Boost?
    /// 서버가 결제를 확인해 줄 수 있는 스토어. 확인하지 못하는 곳에서는 팔지 않는다.
    let stores: OpenStores
    /// 구매할 때 App Store 거래에 새긴다. 산 사람과 쓰는 사람이 같은지 서버가 확인한다.
    let storeAccountToken: UUID?

    /// 한 편을 열기까지 더 봐야 하는 광고 수.
    var adsUntilNextEpisode: Int {
        let missing = episodeCost - balance
        return missing <= 0 || ads.points <= 0 ? 0 : (missing + ads.points - 1) / ads.points
    }

    /// 신규 보너스 기간이면 곱한 값. `daysAhead` 는 며칠 뒤에 받을 것인지다.
    func worth(_ points: Int, daysAhead: Int = 0, now: Date = .now) -> Int {
        guard let boost, now.addingTimeInterval(Double(daysAhead) * 86_400) < boost.endsAt else { return points }
        return points * boost.multiplier
    }

    /// 신규 보너스까지 곱한 출석판. 화면과 알림이 같은 값을 말하게 한다.
    var boostedAttendance: Attendance {
        let next = attendance.streakDay - (attendance.claimedToday ? 1 : 0)
        let points = attendance.points.enumerated().map { worth($1, daysAhead: max(0, $0 - next)) }
        return Attendance(points: points, streakDay: attendance.streakDay, claimedToday: attendance.claimedToday)
    }
}

struct Attendance: Codable, Equatable, Sendable {
    let points: [Int]
    /// 이번 판에서 채운 날 수.
    let streakDay: Int
    let claimedToday: Bool
}

struct Roulette: Codable, Equatable, Sendable {
    struct Slot: Codable, Equatable, Sendable { let points: Int; let percent: Int }
    let slots: [Slot]
    let spunToday: Bool
}

struct AdMission: Codable, Equatable, Sendable {
    let isAvailable: Bool
    let points: Int
    let watchedToday: Int
    let dailyMax: Int
    var hasLeft: Bool { watchedToday < dailyMax }
}

struct VipStatus: Codable, Equatable, Sendable {
    let isActive: Bool
    let expiresAt: Date?
    let willRenew: Bool
    /// 산 곳. 관리와 해지는 그 스토어에서만 할 수 있다.
    let store: StoreKind?
}

enum StoreKind: String, OpenEnum, CaseIterable {
    case appStore = "APP_STORE", playStore = "PLAY_STORE", unknown
    static let fallback = StoreKind.unknown
}

struct OpenStores: Codable, Equatable, Sendable { let appStore: Bool; let playStore: Bool }

struct Boost: Codable, Equatable, Sendable {
    let multiplier: Int
    let endsAt: Date
    func daysLeft(now: Date = .now) -> Int { max(0, Int((endsAt.timeIntervalSince(now) / 86_400).rounded(.up))) }
}

/// 해내면 받는 보너스 하나. `progress` 와 `goal` 은 분이고, 켜고 끄는 것은 0 과 1 이다.
struct Mission: Codable, Equatable, Sendable {
    enum Kind: String, OpenEnum, CaseIterable {
        case watchToday = "WATCH_30_MIN", homeDrama = "HOME_DRAMA_5_MIN", notifications = "NOTIFICATIONS_ON", unknown
        static let fallback = Kind.unknown
    }
    let kind: Kind
    /// 곱하기 전의 값.
    let points: Int
    let progress: Int
    let goal: Int
    let isClaimed: Bool
    var isDone: Bool { progress >= goal }
}

/// 출석과 룰렛의 결과. 오늘 이미 받았으면 `points` 가 0 이다.
struct RewardClaim: Codable, Equatable, Sendable {
    let points: Int
    let slotIndex: Int?
    let rewards: Rewards
}

struct EpisodeUnlock: Codable, Equatable, Sendable {
    enum Spent: String, OpenEnum {
        case none = "NONE", free = "FREE", points = "POINTS", unknown
        static let fallback = Spent.unknown
    }
    let isOpen: Bool
    let spent: Spent
    let rewards: Rewards
}

/// 포인트가 들어오고 나간 한 줄.
struct PointHistoryEntry: Codable, Identifiable, Equatable, Sendable {
    enum Kind: String, OpenEnum, CaseIterable {
        case attendance = "ATTENDANCE", roulette = "ROULETTE", ad = "AD_REWARD", unlock = "EPISODE_UNLOCK", mission = "MISSION", unknown
        static let fallback = Kind.unknown
    }
    struct Work: Codable, Equatable, Sendable { let id: String; let title: String }
    let id: String
    let kind: Kind
    let amount: Int
    let createdAt: Date
    let episode: Work?
}
