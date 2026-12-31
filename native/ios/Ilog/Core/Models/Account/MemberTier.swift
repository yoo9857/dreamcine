import Foundation

/// 활동으로 정해지는 회원 등급. 권한이 아니라 혜택을 가른다.
enum MemberTier: String, OpenEnum, CaseIterable {
    case bronze = "BRONZE", silver = "SILVER", gold = "GOLD", platinum = "PLATINUM", diamond = "DIAMOND"
    static let fallback = MemberTier.bronze

    var label: String {
        switch self {
        case .bronze: "브론즈"
        case .silver: "실버"
        case .gold: "골드"
        case .platinum: "플래티넘"
        case .diamond: "다이아몬드"
        }
    }

    /// 브론즈는 배지가 없는 등급이다. 모두가 배지를 달면 배지가 뜻을 잃는다. (ISS-020)
    var hasBadge: Bool { self != .bronze }
}
