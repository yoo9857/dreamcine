import Foundation

/// 지난번에 본 홈. 앱을 켜자마자 이것을 보여 주고, 새 목록은 뒤에서 받아 바꾼다.
struct FeedSnapshot: Codable, Sendable {
    /// 좋아요 표시가 사람마다 다르므로 다른 계정의 것은 쓰지 않는다.
    let owner: String?
    let popular: [FeedItem]
    let latest: [FeedItem]

    static let defaultFile = URL.cachesDirectory.appending(path: "home-v1.json")

    /// 첫 프레임에 내용이 있으려면 여기서 바로 읽어야 한다. 20개 안팎의 작은 파일 하나라 1ms 정도다.
    static func load(owner: String?, from file: URL = defaultFile) -> FeedSnapshot? {
        guard let data = try? Data(contentsOf: file), let saved = try? JSONDecoder().decode(FeedSnapshot.self, from: data) else { return nil }
        return saved.owner == owner ? saved : nil
    }

    func save(to file: URL = defaultFile) {
        Task.detached(priority: .utility) {
            do { try JSONEncoder().encode(self).write(to: file, options: .atomic) } catch { Log.network.error("홈 보관 실패") }
        }
    }
}
