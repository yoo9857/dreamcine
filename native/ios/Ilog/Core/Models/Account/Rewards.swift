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
    /// 구매할 때 App Store 거래에 새긴다. 산 사람과 쓰는 사람이 같은지 서버가 확인한다.
    let storeAccountToken: UUID?

    /// 한 편을 열기까지 더 봐야 하는 광고 수.
    var adsUntilNextEpisode: Int {
        let missing = episodeCost - balance
        return missing <= 0 || ads.points <= 0 ? 0 : (missing + ads.points - 1) / ads.points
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
        case attendance = "ATTENDANCE", roulette = "ROULETTE", ad = "AD_REWARD", unlock = "EPISODE_UNLOCK", unknown
        static let fallback = Kind.unknown
    }
    struct Work: Codable, Equatable, Sendable { let id: String; let title: String }
    let id: String
    let kind: Kind
    let amount: Int
    let createdAt: Date
    let episode: Work?
}
