import SwiftUI

/// 검색하기 전의 탐색 화면: 최근 검색, 인기 태그, 둘러볼 작품.
struct DiscoverContent: View {
    let recent: RecentSearches
    let onPick: (String) -> Void

    @Environment(\.api) private var api
    @Environment(EngagementStore.self) private var engagement
    @State private var tags: [TrendingTag] = []
    @State private var works: PagedList<FeedItem>?

    private let columns = [GridItem(.adaptive(minimum: 158, maximum: 260), spacing: 14, alignment: .top)]

    var body: some View {
        LazyVStack(alignment: .leading, spacing: 32) {
            if !recent.items.isEmpty {
                VStack(spacing: 12) {
                    SectionHeader(title: "최근 검색", action: ("지우기", recent.clear))
                    FlowLayout { ForEach(recent.items, id: \.self) { text in Button(text) { onPick(text) }.buttonStyle(.quiet) } }.padding(.horizontal, Theme.gutter)
                }
            }
            if !tags.isEmpty {
                VStack(spacing: 12) {
                    SectionHeader(title: "인기 태그")
                    FlowLayout {
                        ForEach(tags) { tag in NavigationLink("#\(tag.name)", value: Route.tag(tag.name)).buttonStyle(.quiet) }
                    }
                    .padding(.horizontal, Theme.gutter)
                }
            }
            if let works {
                VStack(spacing: 14) {
                    SectionHeader(title: "둘러보기")
                    PagedContent(list: works) {
                        LazyVGrid(columns: columns, spacing: 22) {
                            ForEach(works.items.filter(engagement.isVisible)) { item in
                                WorkTile(item: item, place: "discover", showsSignals: true).task { await works.loadMore(near: item) }
                            }
                        }
                        .padding(.horizontal, Theme.gutter)
                    } skeleton: {
                        LazyVGrid(columns: columns, spacing: 22) {
                            ForEach(0..<6, id: \.self) { _ in SkeletonBlock(radius: Theme.Radius.medium).aspectRatio(16 / 11, contentMode: .fit) }
                        }
                        .padding(.horizontal, Theme.gutter)
                    } empty: {
                        PromptView(symbol: "film.fill", title: "아직 작품이 없어요", message: "새 작품이 올라오면 여기에 보여요.")
                    }
                }
            }
        }
        .padding(.vertical, 16)
        .task {
            if works == nil {
                let api = api
                works = PagedList(fetch: { try await api.send(.feed(.popular, cursor: $0)) }, onPage: engagement.note)
            }
            async let list: Void? = works?.loadIfNeeded()
            if tags.isEmpty { tags = (try? await api.send(.trendingTags).items) ?? [] }
            _ = await list
        }
    }
}
