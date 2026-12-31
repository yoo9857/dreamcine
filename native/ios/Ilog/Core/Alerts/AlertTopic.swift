import Foundation

/// 받을 알림의 종류. 두 묶음으로 나누는 까닭은 법에서 광고성 정보에 따로 동의를 받게 하기 때문이다.
enum AlertTopic: String, CaseIterable, Identifiable, Codable, Sendable {
    // 내 활동에 대한 소식
    case newWork, social, resume
    // 추천과 혜택 (광고성 정보)
    case popular, bonus

    var id: String { rawValue }
    var isPromotional: Bool { self == .popular || self == .bonus }
    static let personal = allCases.filter { !$0.isPromotional }
    static let promotional = allCases.filter(\.isPromotional)

    var label: String {
        switch self {
        case .newWork: "팔로우한 크리에이터의 새 작품"
        case .social: "댓글, 팔로워, 메시지"
        case .resume: "보다 멈춘 작품"
        case .popular: "새로운 인기 1위 작품"
        case .bonus: "출석과 보너스 소식"
        }
    }

    var symbol: String {
        switch self {
        case .newWork: "play.rectangle.fill"
        case .social: "bubble.left.fill"
        case .resume: "clock.arrow.circlepath"
        case .popular: "flame.fill"
        case .bonus: "gift.fill"
        }
    }
}

struct AlertSettings: Codable, Equatable, Sendable {
    var topics: Set<AlertTopic> = []
    /// 광고성 정보에 동의하거나 거부한 날. 처리 결과를 알려 줄 때 쓴다.
    var promotionalDecidedAt: Date?

    func wants(_ topic: AlertTopic) -> Bool { topics.contains(topic) }
    var allowsPromotional: Bool { !topics.isDisjoint(with: AlertTopic.promotional) }
}
