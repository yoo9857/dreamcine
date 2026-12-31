import Foundation

enum AgeRating: String, OpenEnum, CaseIterable {
    case all = "ALL", twelve = "A12", fifteen = "A15", nineteen = "A19", unknown
    static let fallback = AgeRating.unknown

    /// 전체 관람가면 배지를 달지 않는다.
    var badge: String? {
        switch self {
        case .all: nil
        case .twelve: "12"
        case .fifteen: "15"
        case .nineteen: "19"
        case .unknown: "연령 확인"
        }
    }
}
