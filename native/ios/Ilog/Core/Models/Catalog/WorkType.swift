import Foundation

enum WorkType: String, OpenEnum, CaseIterable {
    case series = "SERIES", film = "FILM", shortForm = "SHORT_FORM", commercial = "COMMERCIAL", musicVideo = "MUSIC_VIDEO", other = "OTHER"
    static let fallback = WorkType.other

    var label: String {
        switch self {
        case .series: "시리즈"
        case .film: "영화"
        case .shortForm: "숏폼"
        case .commercial: "광고"
        case .musicVideo: "뮤직비디오"
        case .other: "영상"
        }
    }
}
