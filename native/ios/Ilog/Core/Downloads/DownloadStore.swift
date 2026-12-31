import AVFoundation
import Observation

/// VIP 의 다운로드. 앱을 나가도 iOS 가 이어서 받고, 다시 켜면 이어진 상태를 보여 준다.
@MainActor @Observable
final class DownloadStore {
    enum State: Equatable { case none, downloading(Double), ready }

    static let sessionID = "kr.signpost.ilog.downloads"

    private(set) var items: [DownloadedEpisode] = []
    private var progress: [String: Double] = [:]
    @ObservationIgnored private var watchers: [String: NSKeyValueObservation] = [:]
    @ObservationIgnored private var owner: String?
    private let relay = DownloadRelay()
    private let file: URL
    @ObservationIgnored private lazy var session = AVAssetDownloadURLSession(configuration: .background(withIdentifier: Self.sessionID), assetDownloadDelegate: relay, delegateQueue: .main)

    init(directory: URL = .applicationSupportDirectory.appending(path: "downloads")) {
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        file = directory.appending(path: "episodes.json")
        items = (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode([DownloadedEpisode].self, from: $0) } ?? []
    }

    /// 지금 로그인한 사람이 받은 것만 보인다.
    var mine: [DownloadedEpisode] { items.filter { $0.owner == owner }.sorted { $0.savedAt ?? .distantFuture > $1.savedAt ?? .distantFuture } }
    func switchUser(to handle: String?) { owner = handle }

    func state(of id: String) -> State {
        guard let item = mine.first(where: { $0.id == id }) else { return .none }
        return item.isComplete ? .ready : .downloading(progress[id] ?? 0)
    }

    /// 받아 둔 회차. 파일이 사라졌으면 없는 것으로 친다.
    func episode(_ id: String) -> DownloadedEpisode? { mine.first { $0.id == id && $0.file != nil } }

    // MARK: 받기와 지우기

    func start(_ ref: DownloadRequest, playback: Playback) {
        guard let owner, state(of: ref.id) == .none else { return }
        items.append(DownloadedEpisode(id: ref.id, owner: owner, title: ref.title, thumbUrl: ref.thumbUrl, aspectRatio: ref.aspectRatio, creator: ref.creator, playback: playback))
        store()
        let task = session.makeAssetDownloadTask(downloadConfiguration: AVAssetDownloadConfiguration(asset: AVURLAsset(url: playback.masterUrl), title: ref.title))
        task.taskDescription = ref.id
        watchers[ref.id] = relay.follow(task)
        task.resume()
    }

    func remove(_ id: String) async {
        for task in await session.allTasks where task.taskDescription == id { task.cancel() }
        if let url = items.first(where: { $0.id == id && $0.owner == owner })?.file { try? FileManager.default.removeItem(at: url) }
        forget(id)
    }

    // MARK: 진행

    /// 앱이 사는 동안 다운로드 소식을 듣는다.
    func listen() async {
        await resume()
        for await event in relay.events {
            switch event {
            case .progress(let id, let fraction): progress[id] = fraction
            case .located(let id, let path): locate(id, at: path)
            case .ended(let id, let isFailed): finish(id, isFailed: isFailed)
            }
        }
    }

    /// 앱이 꺼진 사이에도 받고 있던 것을 다시 잇고, 끊긴 것은 목록에서 뺀다.
    private func resume() async {
        guard items.contains(where: { !$0.isComplete }) else { return }
        let running = await session.allTasks.compactMap { $0 as? AVAssetDownloadTask }
        for task in running { if let id = task.taskDescription { watchers[id] = relay.follow(task) } }
        let alive = Set(running.compactMap(\.taskDescription))
        for item in items where !item.isComplete && !alive.contains(item.id) { forget(item.id) }
    }

    /// 다 받기 전에 앱이 꺼져도 어디에 받고 있었는지 알 수 있게 바로 적는다.
    private func locate(_ id: String, at path: String) {
        guard let index = items.firstIndex(where: { $0.id == id && !$0.isComplete }) else { return }
        items[index].path = path
        store()
    }

    private func finish(_ id: String, isFailed: Bool) {
        guard let index = items.firstIndex(where: { $0.id == id && !$0.isComplete }) else { return }
        guard !isFailed, items[index].path != nil else { forget(id); return }
        items[index].savedAt = .now
        (progress[id], watchers[id]) = (nil, nil)
        store()
    }

    private func forget(_ id: String) {
        items.removeAll { $0.id == id && $0.owner == owner || $0.id == id && !$0.isComplete }
        (progress[id], watchers[id]) = (nil, nil)
        store()
    }

    private func store() {
        do { try JSONEncoder().encode(items).write(to: file, options: .atomic) } catch { Log.player.error("다운로드 목록 저장 실패") }
    }
}

/// 받을 때 함께 적어 두는 것. 목록이 인터넷 없이도 그려진다.
struct DownloadRequest: Sendable {
    let id: String
    let title: String
    let thumbUrl: URL?
    let aspectRatio: Double?
    let creator: PublicUser?
}
