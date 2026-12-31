import Foundation

private struct TransactionBody: Encodable { let signedTransaction: String }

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
}

extension Endpoint where Response == EpisodeUnlock {
    static func unlock(_ episodeID: String) -> Self { Endpoint(method: .post, path: ["episodes", episodeID, "unlock"]) }
}

extension Endpoint where Response == Page<PointHistoryEntry> {
    static func pointHistory(cursor: String?) -> Self { Endpoint(path: ["rewards", "history"], query: cursor.map { [URLQueryItem(name: "cursor", value: $0)] } ?? []) }
}
