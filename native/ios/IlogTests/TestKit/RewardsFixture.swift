import Foundation
@testable import Ilog

/// 포인트 응답을 필요한 값만 바꿔 만든다.
enum RewardsFixture {
    static func json(balance: Int = 0, free: Int = 10, streak: Int = 0, claimed: Bool = false, spun: Bool = false, watched: Int = 0, vipUntil: String? = nil, boostUntil: String? = nil, sellsVip: Bool = true) -> String {
        """
        {"balance":\(balance),"freeEpisodesLeft":\(free),"episodeCost":100,
         "attendance":{"points":[10,10,20,20,30,30,100],"streakDay":\(streak),"claimedToday":\(claimed)},
         "roulette":{"slots":[{"points":10,"percent":40},{"points":50,"percent":10},{"points":20,"percent":30},{"points":100,"percent":4},{"points":30,"percent":15},{"points":300,"percent":1}],"spunToday":\(spun)},
         "ads":{"isAvailable":true,"points":50,"watchedToday":\(watched),"dailyMax":10},
         "vip":{"isActive":\(vipUntil != nil),"expiresAt":\(vipUntil.map { "\"\($0)\"" } ?? "null"),"willRenew":\(vipUntil != nil),"store":\(vipUntil == nil ? "null" : "\"APP_STORE\"")},
         "missions":[{"kind":"WATCH_30_MIN","points":30,"progress":30,"goal":30,"isClaimed":false},{"kind":"HOME_DRAMA_5_MIN","points":10,"progress":2,"goal":5,"isClaimed":false},{"kind":"NEXT_YEAR","points":5,"progress":0,"goal":1,"isClaimed":false}],
         "boost":\(boostUntil.map { "{\"multiplier\":2,\"endsAt\":\"\($0)\"}" } ?? "null"),
         "stores":{"appStore":\(sellsVip),"playStore":true},
         "storeAccountToken":"3F2504E0-4F89-41D3-9A0C-0305E82C3301"}
        """
    }

    static func rewards(balance: Int = 0, free: Int = 10) throws -> Rewards { try JSONDecoder.ilog.decode(Rewards.self, from: Data(json(balance: balance, free: free).utf8)) }
}
