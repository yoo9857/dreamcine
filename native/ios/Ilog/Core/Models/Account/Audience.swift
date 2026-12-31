import Foundation

/// 이 기기에서 볼 사람의 나이대. 첫 실행 때 고르고, 이보다 높은 등급의 작품은 목록에 나오지 않는다.
/// 19세 이상 작품은 이것만으로 열리지 않는다. 서버가 로그인과 생년월일을 따로 확인한다.
enum Audience: String, CaseIterable, Identifiable, Sendable {
    case child, twelve, fifteen, adult
    var id: String { rawValue }

    var ageLabel: String {
        switch self {
        case .child: "만 12세 미만"
        case .twelve: "만 12~14세"
        case .fifteen: "만 15~18세"
        case .adult: "만 19세 이상"
        }
    }

    var ratingLabel: String {
        switch self {
        case .child: "전체 관람가 작품만"
        case .twelve: "12세 이상 작품까지"
        case .fifteen: "15세 이상 작품까지"
        case .adult: "모든 등급의 작품"
        }
    }

    /// 만 14세 미만일 수 있는 나이대에는 광고성 알림과 활동 기록을 권하지 않는다.
    var mayBeUnderFourteen: Bool { self == .child || self == .twelve }

    func allows(_ rating: AgeRating) -> Bool {
        switch rating {
        case .all: true
        case .twelve: self != .child
        case .fifteen: self == .fifteen || self == .adult
        // 모르는 등급은 가장 높은 등급으로 다룬다.
        case .nineteen, .unknown: self == .adult
        }
    }
}
