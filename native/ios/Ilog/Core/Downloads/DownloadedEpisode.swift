import Foundation

/// 기기에 받아 둔 회차 하나. 인터넷이 없어도 목록과 재생에 필요한 것을 모두 갖고 있다.
struct DownloadedEpisode: Codable, Identifiable, Equatable, Sendable {
    let id: String
    let owner: String
    let title: String
    let thumbUrl: URL?
    let aspectRatio: Double?
    let creator: PublicUser?
    let playback: Playback
    /// iOS 가 정한 저장 위치. 앱을 업데이트하면 앞부분이 바뀌므로 앱 폴더 안의 경로만 적는다.
    var path: String?
    /// 비어 있으면 아직 받는 중이다.
    var savedAt: Date?

    var isComplete: Bool { savedAt != nil }

    /// 받아 둔 파일. 사용자가 iOS 설정에서 지웠으면 없다.
    var file: URL? {
        guard isComplete, let path else { return nil }
        let url = URL.homeDirectory.appending(path: path)
        return FileManager.default.fileExists(atPath: url.path(percentEncoded: false)) ? url : nil
    }

    /// 앱 폴더 안의 경로. 시뮬레이터와 기기는 같은 곳을 `/private` 을 붙여 부르기도 한다.
    static func path(of location: URL, home: URL = .homeDirectory) -> String? {
        let full = location.path(percentEncoded: false)
        guard let range = full.range(of: home.path(percentEncoded: false)) else { return nil }
        return String(full[range.upperBound...])
    }
}
