import SwiftUI

struct SearchView: View {
    @Environment(\.api) private var api
    @Environment(EngagementStore.self) private var engagement
    @State private var text = ""
    @State private var kind: SearchKind = .episode
    @State private var results: PagedList<SearchResult>?
    @State private var searched: Query?
    @State private var recent = RecentSearches()

    private struct Query: Equatable { let text: String; let kind: SearchKind }
    private var query: Query { Query(text: text.trimmingCharacters(in: .whitespacesAndNewlines), kind: kind) }

    var body: some View {
        ScrollView {
            if let results { found(results) } else { DiscoverContent(recent: recent) { text = $0 } }
        }
        .scrollIndicators(.hidden)
        .scrollDismissesKeyboard(.immediately)
        .navigationTitle("검색").toolbarTitleDisplayMode(.inline)
        .searchable(text: $text, placement: .navigationBarDrawer(displayMode: .always), prompt: "작품, 시리즈, 크리에이터")
        .autocorrectionDisabled()
        .textInputAutocapitalization(.never)
        .onSubmit(of: .search) { if query.text.count >= 2 { recent.add(query.text) } }
        .task(id: query) { await search(query) }
    }

    private func found(_ results: PagedList<SearchResult>) -> some View {
        VStack(spacing: 18) {
            ChipBar(values: SearchKind.allCases, selection: $kind, label: \.label)
            PagedContent(list: results) {
                LazyVStack(spacing: 18) {
                    ForEach(results.items.filter(isVisible)) { result in
                        SearchResultRow(result: result)
                            .simultaneousGesture(TapGesture().onEnded { recent.add(query.text) })
                            .task { await results.loadMore(near: result) }
                    }
                }
                .padding(.horizontal, Theme.gutter)
            } skeleton: {
                RowSkeleton(leading: .init(width: 128, height: 72), radius: Theme.Radius.small).padding(.horizontal, Theme.gutter)
            } empty: {
                PromptView(symbol: "magnifyingglass", title: "\(kind.label) 결과가 없어요", message: "다른 낱말로 찾거나 위에서 종류를 바꿔 보세요.")
            }
        }
        .padding(.vertical, 12)
    }

    /// 글자마다 보내지 않고 입력이 잠깐 멈췄을 때 한 번 보낸다. 새 입력이 오면 이전 검색은 취소된다.
    private func search(_ query: Query) async {
        // 서버 규칙: 2자 이상 50자 이하.
        guard query.text.count >= 2 else { (results, searched) = (nil, nil); return }
        // 결과를 보고 돌아왔을 때는 같은 목록과 보던 자리를 그대로 둔다.
        guard query != searched else { return }
        try? await Task.sleep(for: .milliseconds(300))
        guard !Task.isCancelled else { return }
        let api = api
        let list = PagedList<SearchResult> { try await api.send(.search(String(query.text.prefix(50)), kind: query.kind, cursor: $0)) }
        (results, searched) = (list, query)
        await list.loadIfNeeded()
    }

    private func isVisible(_ result: SearchResult) -> Bool {
        if case .episode(let item) = result, !engagement.isVisible(item) { return false }
        let handle = switch result {
        case .series(let hit): hit.creator.handle
        case .episode(let item): item.creator.handle
        case .user(let user, _): user.handle
        }
        return !engagement.blocked.contains(handle)
    }
}
