import Foundation

/// 활동 점수와 등급의 기준. 정본은 `packages/core/src/rules/member-tier.ts` 이고 `ContractTests` 가 어긋남을 잡는다.
enum TierPolicy {
    enum Activity: String, CaseIterable, Identifiable {
        case watchHours, commentsPosted, likesGiven, accountAgeDays, episodesPublished, followerCount, viewsPerHundred
        var id: String { rawValue }

        /// 한 단위의 점수.
        var weight: Int {
            switch self {
            case .episodesPublished: 40
            case .watchHours: 5
            case .accountAgeDays: 2
            case .followerCount, .viewsPerHundred, .commentsPosted, .likesGiven: 1
            }
        }

        /// 점수로 쳐 주는 최대 단위.
        var cap: Int {
            switch self {
            case .followerCount: 50_000
            case .episodesPublished: 1_000
            case .viewsPerHundred: 60_000
            case .accountAgeDays: 3_650
            case .watchHours, .commentsPosted, .likesGiven: 10_000
            }
        }
    }

    static func minimumPoints(_ tier: MemberTier) -> Int {
        switch tier {
        case .bronze: 0
        case .silver: 500
        case .gold: 5_000
        case .platinum: 25_000
        case .diamond: 100_000
        }
    }

    /// 크리에이터가 받는 몫. (rules/entitlements.ts TIER_ALLOWANCE)
    static func allowance(_ tier: MemberTier) -> (hourlyUploads: Int, series: Int) {
        switch tier {
        case .bronze: (2, 5)
        case .silver: (3, 20)
        case .gold: (5, 60)
        case .platinum: (8, 120)
        case .diamond: (12, 200)
        }
    }

    /// 가입한 날부터 쌓인 점수. 지금 앱이 정확히 셈할 수 있는 유일한 항목이다.
    static func joiningPoints(since date: Date, now: Date = .now) -> Int {
        let days = max(0, Int(now.timeIntervalSince(date) / 86_400))
        return min(days, Activity.accountAgeDays.cap) * Activity.accountAgeDays.weight
    }
}
