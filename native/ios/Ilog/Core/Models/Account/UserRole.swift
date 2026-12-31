import Foundation

enum UserRole: String, OpenEnum, CaseIterable {
    case viewer = "VIEWER", member = "MEMBER", creator = "CREATOR", partner = "PARTNER", moderator = "MODERATOR", admin = "ADMIN"
    static let fallback = UserRole.viewer

    /// 운영자는 크리에이터보다 위지만 작품을 올릴 수는 없다. (rules/roles.ts isAuthorRole)
    var canCreate: Bool { self == .creator || self == .partner || self == .admin }

    var label: String {
        switch self {
        case .viewer: "시청자"
        case .member: "정회원"
        case .creator: "크리에이터"
        case .partner: "파트너"
        case .moderator: "운영자"
        case .admin: "관리자"
        }
    }
}

enum UserStatus: String, OpenEnum, CaseIterable {
    case active = "ACTIVE", suspended = "SUSPENDED", deleted = "DELETED"
    static let fallback = UserStatus.active
}
