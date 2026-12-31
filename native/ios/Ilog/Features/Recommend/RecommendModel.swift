import Foundation
import Observation

/// 한 편씩 넘겨 보는 추천. 지금 보는 영상과 바로 앞뒤만 재생기를 갖고, 다음 영상은 미리 받아 둔다.
@MainActor @Observable
final class RecommendModel {
    enum Mode: String, CaseIterable, Identifiable {
        case forYou, following
        var id: Self { self }
        var label: String { self == .forYou ? "추천" : "팔로잉" }
    }

    let mode: Mode
    let list: PagedList<FeedItem>
    private(set) var entries: [Recommendation] = []
    private(set) var players: [String: PlayerModel] = [:]
    private(set) var currentID: String?
    /// 시리즈마다의 회차. 보고 있는 작품의 것만 미리 받는다.
    private(set) var seriesDetails: [String: SeriesDetail] = [:]
    private var isVisible = false
    private let api: APIClient
    private let pool: PlayerPool
    private let allows: (AgeRating) -> Bool
    private let taste: () -> Taste

    init(mode: Mode, owner: String?, api: APIClient, engagement: EngagementStore, history: WatchHistory, pool: PlayerPool, allows: @escaping (AgeRating) -> Bool) {
        self.mode = mode
        self.api = api
        self.allows = allows
        self.pool = pool
        taste = { engagement.taste(history: history.entries) }
        let kind: FeedKind = mode == .forYou ? .popular : .following
        list = PagedList(fetch: { try await api.send(.feed(kind, cursor: $0)) }, onPage: engagement.note)
        if mode == .forYou { list.seed(FeedSnapshot.load(owner: owner)?.popular ?? []) }
        absorb()
    }

    /// 지난번 목록이 있으면 곧바로 재생하고, 새 목록은 보는 동안 뒤에 잇는다.
    func start() async {
        guard list.phase != .loading else { return }
        if currentID == nil, let first = entries.first { focus(first.id) }
        await list.reload()
        absorb()
        if currentID == nil, let first = entries.first { focus(first.id) }
    }

    func focus(_ id: String) {
        guard let index = entries.firstIndex(where: { $0.id == id }) else { return }
        currentID = id
        let window = entries[max(0, index - 1)...min(entries.count - 1, index + pool.lookahead)]
        for (key, player) in players where !window.contains(where: { $0.id == key }) {
            player.pause()
            players[key] = nil
        }
        for entry in window {
            let player = players[entry.id] ?? make(entry)
            if entry.id == id { if isVisible { play(player, entry.item) } } else {
                player.pause()
                if player.phase == .idle { Task { await player.load(title: entry.item.title, autoplay: false) } }
            }
        }
        Task {
            await loadSeries(of: entries[index].item)
            updateLooping(entries[index])
            if let last = list.items.last, entries.count - index <= 4 { await list.loadMore(near: last) }
            absorb()
        }
    }

    // MARK: 회차

    func episodes(of item: FeedItem) -> SeriesDetail? {
        seriesDetails[item.series.id].map { SeriesDetail(series: $0.series, episodes: $0.episodes.filter { allows($0.ageRating) }) }
    }

    @discardableResult
    func loadSeries(of item: FeedItem) async -> APIError? {
        guard seriesDetails[item.series.id] == nil else { return nil }
        do {
            seriesDetails[item.series.id] = try await api.send(.series(item.series.id))
            return nil
        } catch {
            return APIError.from(error)
        }
    }

    /// 화면은 그대로 두고 이 자리의 영상만 다른 회차로 바꾼다.
    func play(_ episode: Episode, in id: String) {
        guard let index = entries.firstIndex(where: { $0.id == id }), entries[index].item.id != episode.id else { return }
        players[id]?.pause()
        entries[index].item = entries[index].item.replaced(by: episode, poster: seriesDetails[episode.seriesId]?.series.posterUrl)
        let player = make(entries[index])
        updateLooping(entries[index])
        if isVisible, currentID == id { play(player, entries[index].item) }
    }

    /// 한 화가 끝나면 다음 화로 이어진다. 마지막 화는 되풀이한다.
    func advance(_ id: String) {
        guard let entry = entries.first(where: { $0.id == id }), let next = episodes(of: entry.item)?.next(after: entry.item.id) else { return }
        play(next, in: id)
    }

    private func updateLooping(_ entry: Recommendation) {
        players[entry.id]?.isLooping = episodes(of: entry.item)?.next(after: entry.item.id) == nil
    }

    func setVisible(_ visible: Bool) {
        isVisible = visible
        guard let currentID, let player = players[currentID], let entry = entries.first(where: { $0.id == currentID }) else { return }
        if visible { play(player, entry.item) } else { player.pause() }
    }

    /// 이미 보여 준 순서는 바꾸지 않는다. 넘기는 도중에 다음 영상이 바뀌면 길을 잃는다.
    private func absorb() {
        let known = Set(entries.map(\.id))
        let fresh = list.items.filter { !known.contains($0.id) }
        entries += mode == .forYou ? Recommender.rank(fresh, taste: taste()) : fresh.map { Recommendation(item: $0, reason: .following) }
    }

    private func play(_ player: PlayerModel, _ item: FeedItem) {
        if player.phase == .idle { Task { await pool.start(player, title: item.title) } } else { player.play() }
    }

    @discardableResult
    private func make(_ entry: Recommendation) -> PlayerModel {
        let ref = EpisodeRef(entry.item)
        let player = pool.player(for: ref) { ref }
        player.isLooping = true
        players[entry.id] = player
        return player
    }
}
