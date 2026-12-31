import Foundation
import Observation

/// 커서 목록의 공통 동작: 첫 로드, 이어 받기, 새로고침, 중복 제거, 늦게 온 응답 버리기.
@MainActor @Observable
final class PagedList<Item: Identifiable & Decodable & Sendable> where Item.ID: Sendable {
    enum Phase: Equatable { case idle, loading, loaded, failed(APIError) }

    private(set) var items: [Item] = []
    private(set) var phase: Phase = .idle
    private(set) var isLoadingMore = false
    private(set) var moreError: APIError?

    private var cursor: String?
    private var generation = 0
    private let fetch: (String?) async throws -> Page<Item>
    private let onPage: ([Item]) -> Void

    init(fetch: @escaping (String?) async throws -> Page<Item>, onPage: @escaping ([Item]) -> Void = { _ in }) {
        self.fetch = fetch
        self.onPage = onPage
    }

    var isEmpty: Bool { phase == .loaded && items.isEmpty }

    func loadIfNeeded() async {
        guard phase == .idle else { return }
        await reload()
    }

    /// 지난번에 받아 둔 것을 먼저 보여 준다. 이어 받기는 새 목록을 받은 뒤부터 한다.
    func seed(_ saved: [Item]) {
        guard phase == .idle, !saved.isEmpty else { return }
        items = saved
        phase = .loaded
    }

    /// 이미 보이는 목록이 있으면 지우지 않는다. 새로고침이 실패해도 보던 것은 남는다.
    func reload() async {
        generation += 1
        let current = generation
        if items.isEmpty { phase = .loading }
        do {
            let page = try await fetch(nil)
            guard current == generation else { return }
            replace(with: page)
        } catch {
            guard current == generation else { return }
            guard let failure = APIError.from(error) else {
                // 화면을 떠나 취소됐다. 돌아오면 다시 받도록 처음 상태로 돌린다.
                phase = items.isEmpty ? .idle : .loaded
                return
            }
            if items.isEmpty { phase = .failed(failure) } else { moreError = failure }
        }
    }

    /// 끝에서 네 번째 항목이 보일 때 미리 받는다.
    func loadMore(near item: Item) async {
        guard items.suffix(4).contains(where: { $0.id == item.id }), moreError == nil else { return }
        await loadMore()
    }

    func loadMore() async {
        guard let cursor, !isLoadingMore, phase == .loaded else { return }
        isLoadingMore = true
        moreError = nil
        defer { isLoadingMore = false }
        let current = generation
        do {
            let page = try await fetch(cursor)
            guard current == generation else { return }
            append(page)
        } catch {
            guard current == generation, let failure = APIError.from(error) else { return }
            if failure.code == .feedInvalidCursor { await reload() } else { moreError = failure }
        }
    }

    func insert(_ item: Item) { items.insert(item, at: 0) }
    func remove(id: Item.ID) { items.removeAll { $0.id == id } }
    func update(id: Item.ID, _ change: (inout Item) -> Void) {
        if let index = items.firstIndex(where: { $0.id == id }) { change(&items[index]) }
    }

    private func replace(with page: Page<Item>) {
        items = []
        cursor = nil
        moreError = nil
        phase = .loaded
        append(page)
    }

    /// 받는 사이 새 글이 올라오면 같은 항목이 두 페이지에 걸칠 수 있다.
    private func append(_ page: Page<Item>) {
        var seen = Set(items.map(\.id))
        items += page.items.filter { seen.insert($0.id).inserted }
        cursor = page.nextCursor == cursor ? nil : page.nextCursor
        onPage(page.items)
    }
}
