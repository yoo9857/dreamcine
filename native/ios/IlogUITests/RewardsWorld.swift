import Foundation

/// 포인트 제도를 켠 서버. 규칙은 `packages/core/src/rules/rewards.ts` 와 같고, 나머지는 `MemberWorld` 가 답한다.
final class RewardsWorld: @unchecked Sendable {
    private let lock = NSLock()
    private var balance = 0
    private var free: Int
    private var streak = 2
    private var hasClaimed = false
    private var hasSpun = false
    private var adsWatched = 0
    private var isVip = false
    private var opened: Set<String> = []

    init(freeEpisodes: Int) { free = freeEpisodes }

    func respond(_ request: MockServer.Request) -> (status: Int, json: String, headers: [String: String]) {
        lock.withLock {
            let path = request.path.replacingOccurrences(of: "/api/", with: "")
            switch (request.method, path) {
            case ("GET", "rewards"): return ok(rewards)
            case ("GET", "rewards/history"):
                return ok(#"{"items":[{"id":"h1","kind":"ATTENDANCE","amount":20,"createdAt":"2026-12-31T03:00:00.000Z","episode":null},{"id":"h2","kind":"EPISODE_UNLOCK","amount":-100,"createdAt":"2026-12-30T12:00:00.000Z","episode":{"id":"e1","title":"작품 1"}},{"id":"h3","kind":"AD_REWARD","amount":50,"createdAt":"2026-12-30T11:00:00.000Z","episode":null}],"nextCursor":null}"#)
            case ("POST", "rewards/attendance"):
                let points = hasClaimed ? 0 : 20
                if !hasClaimed { (hasClaimed, streak, balance) = (true, streak + 1, balance + points) }
                return ok(#"{"points":\#(points),"slotIndex":null,"rewards":\#(rewards)}"#)
            case ("POST", "rewards/roulette"):
                if hasSpun { return ok(#"{"points":0,"slotIndex":null,"rewards":\#(rewards)}"#) }
                (hasSpun, balance) = (true, balance + 30)
                return ok(#"{"points":30,"slotIndex":4,"rewards":\#(rewards)}"#)
            case ("GET", "rewards/ads/admob"):
                (adsWatched, balance) = (adsWatched + 1, balance + 50)
                return ok("{}")
            case ("POST", "membership/apple"):
                isVip = request.body.contains("signedTransaction")
                return ok(rewards)
            case ("POST", _) where path.hasSuffix("/unlock"): return ok(unlock(path.split(separator: "/")[1].description))
            case ("GET", _) where path.hasSuffix("/playback"):
                let id = path.split(separator: "/")[1].description
                let isOpen = isVip || opened.contains(id)
                let reply = MemberWorld.respond(request)
                let access = #","access":{"isOpen":\#(isOpen),"previewSec":\#(isOpen ? "null" : "4"),"maxQuality":\#(isVip ? "null" : "720"),"canDownload":\#(isVip)}}"#
                return ok(reply.json.dropLast().replacingOccurrences(of: #""startAtSec":7"#, with: #""startAtSec":0"#)
                    .replacingOccurrences(of: #""renditions":["#, with: #""renditions":[{"name":"1080p","width":1920,"height":1080},"#) + access)
            default: return MemberWorld.respond(request)
            }
        }
    }

    private func unlock(_ id: String) -> String {
        var spent = "NONE"
        if !isVip, !opened.contains(id) {
            if free > 0 { (free, spent) = (free - 1, "FREE") } else if balance >= 100 { (balance, spent) = (balance - 100, "POINTS") } else {
                return #"{"isOpen":false,"spent":"NONE","rewards":\#(rewards)}"#
            }
            opened.insert(id)
        }
        return #"{"isOpen":true,"spent":"\#(spent)","rewards":\#(rewards)}"#
    }

    private var rewards: String {
        """
        {"balance":\(balance),"freeEpisodesLeft":\(free),"episodeCost":100,
         "attendance":{"points":[10,10,20,20,30,30,100],"streakDay":\(streak),"claimedToday":\(hasClaimed)},
         "roulette":{"slots":[{"points":10,"percent":40},{"points":50,"percent":10},{"points":20,"percent":30},{"points":100,"percent":4},{"points":30,"percent":15},{"points":300,"percent":1}],"spunToday":\(hasSpun)},
         "ads":{"isAvailable":true,"points":50,"watchedToday":\(adsWatched),"dailyMax":10},
         "vip":{"isActive":\(isVip),"expiresAt":\(isVip ? "\"2027-12-31T00:00:00.000Z\"" : "null"),"willRenew":\(isVip),"store":\(isVip ? "\"APP_STORE\"" : "null")},
         "missions":[{"kind":"WATCH_30_MIN","points":30,"progress":4,"goal":30,"isClaimed":false},{"kind":"HOME_DRAMA_5_MIN","points":10,"progress":4,"goal":5,"isClaimed":false}],
         "boost":null,"stores":{"appStore":true,"playStore":false},
         "storeAccountToken":"3F2504E0-4F89-41D3-9A0C-0305E82C3301"}
        """
    }

    private func ok(_ json: String) -> (status: Int, json: String, headers: [String: String]) { (200, json, [:]) }
}
