import Foundation
import Observation
import UIKit

/// 위쪽 탭 하나. 형식이 없으면 전체다.
struct QuickCategory: Hashable, Identifiable {
    let type: WorkType?
    static let all = QuickCategory(type: nil)
    var id: String { type?.rawValue ?? "ALL" }
    var label: String { type?.label ?? "전체" }
}

/// 훑어보는 동안 지금 보는 카드 하나만 소리 없이 재생한다.
@MainActor @Observable
final class QuickWatchModel {
    enum Sort: String, CaseIterable, Identifiable {
        case latest, popular
        var id: Self { self }
        var label: String { self == .latest ? "최신순" : "인기순" }
        var headline: String { self == .latest ? "새로 올라온 작품" : "지금 많이 보는 작품" }
    }

    var sort: Sort = .latest
    private(set) var preview: PlayerModel?
    private(set) var focusedRow: String?
    private var pending: Task<Void, Never>?
    private let lists: [Sort: PagedList<FeedItem>]
    private let pool: PlayerPool
    private let connectivity: Connectivity

    init(api: APIClient, engagement: EngagementStore, pool: PlayerPool, connectivity: Connectivity) {
        self.pool = pool
        self.connectivity = connectivity
        lists = Dictionary(uniqueKeysWithValues: Sort.allCases.map { sort in
            (sort, PagedList(fetch: { cursor in
                let page = try await api.send(.feed(sort == .latest ? .latest : .popular, cursor: cursor))
                if sort == .popular, cursor == nil { engagement.notePopular(page.items) }
                return page
            }, onPage: engagement.note))
        })
    }

    var list: PagedList<FeedItem> { lists[sort]! }

    /// 최신순으로 볼 때도 인기 배지를 붙이려면 인기 순서를 알아야 한다. 지금 보는 목록을 먼저 받는다.
    func start() async {
        await list.loadIfNeeded()
        for list in lists.values { await list.loadIfNeeded() }
    }

    /// 실제로 작품이 있는 형식만 탭으로 만든다. 정렬을 바꿔도 탭이 사라지지 않게 받은 것을 모두 본다.
    var categories: [QuickCategory] {
        let types = Set(lists.values.flatMap { $0.items.map(\.workType) })
        return [.all] + WorkType.allCases.filter(types.contains).map { QuickCategory(type: $0) }
    }

    func items(in category: QuickCategory, where isVisible: (FeedItem) -> Bool) -> [FeedItem] {
        list.items.filter { (category.type == nil || $0.workType == category.type) && isVisible($0) }
    }

    private var canPreview: Bool { connectivity.allowsPreloading && UIAccessibility.isVideoAutoplayEnabled }

    /// 한 줄에 둘이 있으면 이만큼씩 번갈아 움직인다.
    private static let turn = 5.0

    /// 손이 멈춘 줄만 재생한다. 빠르게 지나가는 카드를 모두 받으면 느려지고 데이터만 쓴다.
    func focus(_ row: QuickRow?) {
        guard canPreview else { stop(); return }
        guard row?.id != focusedRow else { return }
        stop()
        guard let row else { return }
        focusedRow = row.id
        pending = Task {
            try? await Task.sleep(for: .milliseconds(220))
            var index = 0
            while !Task.isCancelled {
                await show(row.items[index % row.items.count])
                guard row.items.count > 1 else { return }
                try? await Task.sleep(for: .seconds(Self.turn))
                index += 1
            }
        }
    }

    private func show(_ item: FeedItem) async {
        let player = pool.preview(for: EpisodeRef(item))
        player.isMuted = preview?.isMuted ?? true
        preview?.pause()
        preview = player
        await pool.start(player, title: item.title)
    }

    func stop() {
        pending?.cancel()
        preview?.pause()
        (preview, focusedRow) = (nil, nil)
    }

    /// 누른 작품이 미리보기 중이면 그 재생기를 그대로 넘긴다. 보던 장면부터 소리와 함께 이어진다.
    func handOver(_ id: String) {
        pending?.cancel()
        if let preview, preview.episodeID == id, preview.phase == .ready { pool.adopt(preview) } else { preview?.pause() }
        (preview, focusedRow) = (nil, nil)
    }
}
