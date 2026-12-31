import Foundation

struct Me: Codable, Hashable, Sendable {
    let id: String
    let handle: String
    let email: String
    let displayName: String
    let bio: String?
    let avatarUrl: URL?
    /// 비밀번호 없이 만든 계정은 삭제할 때 비밀번호를 묻지 않는다.
    let hasPassword: Bool
    let role: UserRole
    let status: UserStatus
    let emailVerified: Date?
    let createdAt: Date
}
