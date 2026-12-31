import Foundation
import Observation

/// 다시 열 때 필요한 만큼만 담은 시청 기록 한 줄.
struct HistoryEntry: Codable, Hashable, Sendable, Identifiable {
    let episodeID: String
    let title: String
    let thumbUrl: URL?
    let aspectRatio: Double?
    let creator: PublicUser?
    var position: Int
    var duration: Int
    var isCompleted: Bool
    var watchedAt: Date

    var id: String { episodeID }
    var progress: Double { duration > 0 ? min(1, Double(position) / Double(duration)) : 0 }
    /// 거의 시작하지 않았거나 끝까지 본 것은 이어볼 것이 아니다.
    var isResumable: Bool { !isCompleted && position >= 3 && progress < 0.95 }
}

/// 이어보기와 시청 기록. 목록을 주는 서버 API 가 없어 이 기기에 계정별로 보관한다.
@MainActor @Observable
final class WatchHistory {
    private(set) var entries: [HistoryEntry] = []
    private var owner: String
    private var saveTask: Task<Void, Never>?
    private let directory: URL
    static let limit = 100

    /// 처음부터 주인을 알고 시작한다. 앱을 켠 직후에 본 것이 다른 사람의 기록으로 들어가지 않는다.
    init(owner: String? = nil, directory: URL = .applicationSupportDirectory.appending(path: "history")) {
        self.owner = owner ?? "guest"
        self.directory = directory
    }

    var resumable: [HistoryEntry] { entries.filter(\.isResumable) }

    func entry(for episodeID: String) -> HistoryEntry? { entries.first { $0.episodeID == episodeID } }

    func switchUser(to handle: String?) async {
        await saveTask?.value
        owner = handle ?? "guest"
        let (file, current) = (file, owner)
        let loaded = await Task.detached { (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode([HistoryEntry].self, from: $0) } }.value
        if current == owner { entries = loaded ?? [] }
    }

    func record(_ entry: HistoryEntry) {
        entries.removeAll { $0.id == entry.id }
        entries.insert(entry, at: 0)
        if entries.count > Self.limit { entries.removeLast(entries.count - Self.limit) }
        save()
    }

    func remove(_ id: String) { entries.removeAll { $0.id == id }; save() }
    func clear() { entries = []; save() }

    private var file: URL { directory.appending(path: "\(owner).json") }

    /// 재생 중 자주 불리므로 모았다가 화면과 무관한 곳에서 쓴다.
    private func save() {
        saveTask?.cancel()
        let (snapshot, file, directory) = (entries, file, directory)
        saveTask = Task.detached(priority: .utility) {
            try? await Task.sleep(for: .milliseconds(300))
            guard !Task.isCancelled else { return }
            try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            do {
                try JSONEncoder().encode(snapshot).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            } catch {
                Log.session.error("시청 기록 저장 실패")
            }
        }
    }
}
