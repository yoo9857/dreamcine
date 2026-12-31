import Foundation

/// 취향 설문의 장르. 서버에는 장르 항목이 없어, 크리에이터가 붙인 태그를 묶어 장르로 본다.
enum Genre: String, CaseIterable, Codable, Identifiable, Sendable {
    case action, fantasy, sf, thriller, horror, romance, drama, adventure, mystery, healing, music, experimental
    var id: String { rawValue }

    var label: String {
        switch self {
        case .action: "액션"
        case .fantasy: "판타지"
        case .sf: "SF"
        case .thriller: "스릴러"
        case .horror: "호러"
        case .romance: "로맨스"
        case .drama: "드라마"
        case .adventure: "모험"
        case .mystery: "미스터리"
        case .healing: "힐링"
        case .music: "음악"
        case .experimental: "실험 영상"
        }
    }

    /// 이 장르로 치는 태그. 한글과 영어를 함께 본다.
    var tags: [String] {
        switch self {
        case .action: ["action", "액션"]
        case .fantasy: ["fantasy", "판타지"]
        case .sf: ["sf", "sci-fi", "공상과학"]
        case .thriller: ["thriller", "스릴러", "느와르"]
        case .horror: ["horror", "호러", "공포"]
        case .romance: ["romance", "로맨스", "멜로"]
        case .drama: ["drama", "드라마"]
        case .adventure: ["adventure", "모험", "어드벤처"]
        case .mystery: ["mystery", "미스터리", "추리"]
        case .healing: ["healing", "힐링", "일상"]
        case .music: ["music", "음악", "뮤직비디오"]
        case .experimental: ["experimental", "실험", "아트"]
        }
    }
}

/// 설문에서 고른 것.
struct TasteProfile: Codable, Hashable, Sendable {
    var genres: Set<Genre> = []
    var formats: Set<WorkType> = []
    var isEmpty: Bool { genres.isEmpty && formats.isEmpty }
}
