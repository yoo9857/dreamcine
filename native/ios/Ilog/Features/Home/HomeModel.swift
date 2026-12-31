import Foundation
import Observation

@MainActor @Observable
final class HomeModel {
    enum Phase: Equatable { case loading, loaded, failed(APIError) }

    let owner: String?
    private(set) var phase: Phase = .loading
    private(set) var popular: [FeedItem] = []
    var kind: FeedKind = .latest
    let works: [FeedKind: PagedList<FeedItem>]

    private let api: APIClient
    private let engagement: EngagementStore
    private let snapshotFile: URL
    private var loadedAt: Date?
    /// 이보다 오래 다른 화면에 있다 돌아오면 새 작품이 있는지 본다.
    private static let freshness: TimeInterval = 300

    init(owner: String?, api: APIClient, engagement: EngagementStore, snapshotFile: URL = FeedSnapshot.defaultFile) {
        self.owner = owner
        self.snapshotFile = snapshotFile
        self.api = api
        self.engagement = engagement
        works = Dictionary(uniqueKeysWithValues: FeedKind.allCases.map { kind in
            (kind, PagedList(fetch: { try await api.send(.feed(kind, cursor: $0)) }, onPage: engagement.note))
        })
        if let saved = FeedSnapshot.load(owner: owner, from: snapshotFile), !saved.popular.isEmpty {
            popular = saved.popular
            phase = .loaded
            works[.latest]?.seed(saved.latest)
            engagement.note(saved.popular + saved.latest)
            engagement.notePopular(saved.popular)
        }
    }

    /// 화면에 들어올 때마다 불리지만, 방금 받은 것이면 아무것도 하지 않는다. 보던 자리도 그대로다.
    func loadIfStale() async {
        if let loadedAt, loadedAt.timeIntervalSinceNow > -Self.freshness { return }
        await reload()
    }

    /// 두 목록을 함께 청한다. 차례로 하면 기다림이 두 배가 된다.
    func reload() async {
        async let hero: Void = loadPopular()
        async let list: Void? = works[kind]?.reload()
        _ = await (hero, list)
        guard phase == .loaded, !Task.isCancelled else { return }
        loadedAt = .now
        FeedSnapshot(owner: owner, popular: popular, latest: Array(works[.latest]?.items.prefix(20) ?? [])).save(to: snapshotFile)
    }

    private func loadPopular() async {
        do {
            let page = try await api.send(.feed(.popular, cursor: nil))
            engagement.note(page.items)
            engagement.notePopular(page.items)
            if popular != page.items { popular = page.items }
            phase = .loaded
        } catch {
            // 이미 보여 준 것이 있으면 실패해도 지우지 않는다.
            if let failure = APIError.from(error), popular.isEmpty { phase = .failed(failure) }
        }
    }

    /// 인기작을 만든 순서대로, 겹치지 않게.
    var creators: [PublicUser] {
        var seen = Set<String>()
        return popular.map(\.creator).filter { seen.insert($0.handle).inserted }
    }
}
