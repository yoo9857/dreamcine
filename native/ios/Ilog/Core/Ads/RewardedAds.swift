import Foundation

/// 보상형 광고 한 편. 광고사를 바꿔도 화면은 이 문만 안다.
@MainActor
protocol RewardedAds: AnyObject {
    /// 이 앱에 광고사가 연결되어 있는가.
    var isConfigured: Bool { get }
    /// 끝까지 봤으면 참. 포인트는 이 값이 아니라 광고사가 서버에 보낸 확인으로 쌓인다.
    func show(for userID: String, audience: Audience) async throws -> Bool
}

enum RewardedAdFailure: Error { case notConfigured, nothingToShow }
