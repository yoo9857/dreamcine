import Foundation

/// 1:1 메시지를 받는 범위.
enum DmPolicy: String, OpenEnum, CaseIterable, Identifiable {
    case everyone = "EVERYONE", followers = "FOLLOWERS", nobody = "NOBODY"
    static let fallback = DmPolicy.everyone
    var id: String { rawValue }
    var label: String {
        switch self {
        case .everyone: "모두"
        case .followers: "내 팔로워만"
        case .nobody: "받지 않기"
        }
    }
}

struct MessagingPreference: Codable, Hashable, Sendable {
    let dmPolicy: DmPolicy
}

struct ConsentPreferences: Decodable, Hashable, Sendable {
    let terms: Bool
    let privacy: Bool
    let marketing: Bool
}
