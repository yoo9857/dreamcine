import Foundation

struct PublicUser: Codable, Hashable, Sendable, Identifiable {
    let handle: String
    let displayName: String
    let avatarUrl: URL?
    /// 등급과 인증은 검색의 사용자 결과에는 오지 않는다.
    var tier: MemberTier?
    var isVerified: Bool?
    /// 구독 중일 때만 온다.
    var isVip: Bool?
    var id: String { handle }
}
