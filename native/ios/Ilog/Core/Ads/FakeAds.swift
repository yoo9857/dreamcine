#if DEBUG
import Foundation

/// 화면 테스트용. 가짜 서버에 광고사 대신 확인을 보낸다. 운영 서버는 서명이 없어 받아 주지 않는다.
@MainActor
final class FakeAds: RewardedAds {
    private let api: APIClient
    init(api: APIClient) { self.api = api }
    var isConfigured: Bool { true }

    func show(for userID: String, audience: Audience) async throws -> Bool {
        _ = try? await api.send(Endpoint<NoContent>(path: ["rewards", "ads", "admob"], query: [URLQueryItem(name: "user_id", value: userID)]))
        return true
    }
}
#endif
