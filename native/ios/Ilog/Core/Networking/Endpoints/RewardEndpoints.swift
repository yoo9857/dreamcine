import Foundation

private struct TransactionBody: Encodable { let signedTransaction: String }
private struct MissionBody: Encodable { let kind: String }
private struct WatchBody: Encodable { let episodeId: String; let seconds: Int; let isFromHome: Bool }

extension Endpoint where Response == Rewards {
    /// 서버에서 포인트 제도를 켜지 않았으면 404 다.
    static var rewards: Self { Endpoint(path: ["rewards"]) }

    static func registerMembership(_ signedTransaction: String) -> Self {
        Endpoint(method: .post, path: ["membership", "apple"], body: .json(TransactionBody(signedTransaction: signedTransaction)))
    }
}

extension Endpoint where Response == RewardClaim {
    static var claimAttendance: Self { Endpoint(method: .post, path: ["rewards", "attendance"]) }
    static var spinRoulette: Self { Endpoint(method: .post, path: ["rewards", "roulette"]) }
    static func claimMission(_ kind: Mission.Kind) -> Self { Endpoint(method: .post, path: ["rewards", "missions"], body: .json(MissionBody(kind: kind.rawValue))) }
}

extension Endpoint where Response == NoContent {
    /// 앱이 실제로 튼 시간. 얼마를 인정할지는 서버가 정한다.
    static func reportWatch(_ episodeID: String, seconds: Int, isFromHome: Bool) -> Self {
        Endpoint(method: .post, path: ["rewards", "watch"], body: .json(WatchBody(episodeId: episodeID, seconds: seconds, isFromHome: isFromHome)))
    }
}

extension Endpoint where Response == EpisodeUnlock {
    static func unlock(_ episodeID: String) -> Self { Endpoint(method: .post, path: ["episodes", episodeID, "unlock"]) }
}

extension Endpoint where Response == Page<PointHistoryEntry> {
    static func pointHistory(cursor: String?) -> Self { Endpoint(path: ["rewards", "history"], query: cursor.map { [URLQueryItem(name: "cursor", value: $0)] } ?? []) }
}
