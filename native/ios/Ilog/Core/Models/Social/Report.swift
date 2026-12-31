import Foundation

enum ReportTarget: Hashable, Sendable {
    case episode(id: String), series(id: String), comment(id: String), user(id: String)

    var kind: String {
        switch self {
        case .episode: "EPISODE"
        case .series: "SERIES"
        case .comment: "COMMENT"
        case .user: "USER"
        }
    }

    var id: String {
        switch self {
        case .episode(let id), .series(let id), .comment(let id), .user(let id): id
        }
    }
}

enum ReportReason: String, CaseIterable, Sendable, Identifiable {
    case sexual = "SEXUAL", violence = "VIOLENCE", hate = "HATE", spam = "SPAM", copyright = "COPYRIGHT", minorSafety = "MINOR_SAFETY", other = "OTHER"
    var id: String { rawValue }
    var label: String {
        switch self {
        case .sexual: "선정적인 내용"
        case .violence: "폭력적이거나 잔인한 내용"
        case .hate: "혐오, 괴롭힘"
        case .spam: "스팸, 사기"
        case .copyright: "저작권 침해"
        case .minorSafety: "아동, 청소년 안전 문제"
        case .other: "기타"
        }
    }
}
