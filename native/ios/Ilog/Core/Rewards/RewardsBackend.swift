import Foundation

/// 포인트를 셈하는 곳. 앱에서는 늘 서버이고, 개발 중에만 기기 안의 체험판으로 바꿀 수 있다.
protocol RewardsBackend: Sendable {
    func rewards() async throws -> Rewards
    func claimAttendance() async throws -> RewardClaim
    func spinRoulette() async throws -> RewardClaim
    func claim(_ mission: Mission.Kind) async throws -> RewardClaim
    /// 본 시간을 모은다. 실패가 감상을 방해하면 안 되므로 알리지 않는다.
    func watched(_ episodeID: String, seconds: Double, isFromHome: Bool, by viewer: String) async
    func unlock(_ episodeID: String) async throws -> EpisodeUnlock
    func register(_ signedTransaction: String) async throws -> Rewards
    func history(cursor: String?) async throws -> Page<PointHistoryEntry>
    /// 광고를 끝까지 봤다. 서버는 이 말을 믿지 않고 광고사의 확인을 기다리므로 아무 일도 하지 않는다.
    func adFinished() async
}

struct RewardsServer: RewardsBackend {
    private let api: APIClient
    private let reports: WatchReports

    init(api: APIClient) {
        self.api = api
        reports = WatchReports { _ = try await api.send(.reportWatch($0, seconds: $1, isFromHome: $2)) }
    }

    func rewards() async throws -> Rewards { try await api.send(.rewards) }
    func claimAttendance() async throws -> RewardClaim { try await api.send(.claimAttendance) }
    func spinRoulette() async throws -> RewardClaim { try await api.send(.spinRoulette) }
    func claim(_ mission: Mission.Kind) async throws -> RewardClaim { try await api.send(.claimMission(mission)) }
    func watched(_ episodeID: String, seconds: Double, isFromHome: Bool, by viewer: String) async { await reports.add(episodeID, seconds: seconds, isFromHome: isFromHome, by: viewer) }
    func unlock(_ episodeID: String) async throws -> EpisodeUnlock { try await api.send(.unlock(episodeID)) }
    func register(_ signedTransaction: String) async throws -> Rewards { try await api.send(.registerMembership(signedTransaction)) }
    func history(cursor: String?) async throws -> Page<PointHistoryEntry> { try await api.send(.pointHistory(cursor: cursor)) }
    func adFinished() async {}
}
