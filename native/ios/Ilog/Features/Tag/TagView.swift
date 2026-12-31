import SwiftUI

struct TagView: View {
    let name: String
    @Environment(\.api) private var api
    @Environment(EngagementStore.self) private var engagement
    @State private var list: PagedList<FeedItem>?

    var body: some View {
        ScrollView {
            if let list {
                PagedContent(list: list) {
                    FeedGrid(items: list.items.filter(engagement.isVisible), place: "tag") { await list.loadMore(near: $0) }
                } skeleton: {
                    FeedGridSkeleton()
                } empty: {
                    PromptView(symbol: "number", title: "이 태그의 작품이 없어요", message: "다른 태그를 둘러보세요.")
                }
                .padding(.vertical, 12)
            }
        }
        .navigationTitle("#\(name)")
        .task {
            if list == nil {
                let (api, name) = (api, name)
                list = PagedList(fetch: { try await api.send(.tag(name, cursor: $0)) }, onPage: engagement.note)
            }
            await list?.loadIfNeeded()
        }
    }
}
