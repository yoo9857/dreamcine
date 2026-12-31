import SwiftUI

struct MemberWorks: View {
    enum Kind { case liked, following }
    let kind: Kind

    @Environment(\.api) private var api
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router
    @State private var list: PagedList<FeedItem>?
    @State private var loadedFor: String?

    var body: some View {
        if session.me == nil {
            PromptView(symbol: kind == .liked ? "heart.fill" : "person.2.fill", title: "로그인하면 볼 수 있어요",
                       message: kind == .liked ? "좋아요를 누른 작품을 한곳에 모아 드려요." : "팔로우한 크리에이터의 새 작품을 놓치지 마세요.",
                       action: ("로그인", { router.sheet = .signIn }))
        } else {
            // 빈 Group 에 붙인 task 는 불리지 않으므로 항상 있는 틀을 쓴다.
            ZStack {
                if let list {
                    PagedContent(list: list) {
                        FeedGrid(items: list.items.filter(isVisible), place: "library") { await list.loadMore(near: $0) }
                    } skeleton: {
                        FeedGridSkeleton()
                    } empty: {
                        PromptView(symbol: kind == .liked ? "heart.fill" : "person.2.fill", title: kind == .liked ? "좋아요한 작품이 없어요" : "새 작품이 없어요",
                                   message: "마음에 드는 작품을 만나면 하트를 누르고 크리에이터를 팔로우해 보세요.", action: ("작품 둘러보기", { router.tab = .quickWatch }))
                    }
                }
            }
            .task(id: key) { if loadedFor != key { await load() } }
        }
    }

    private func isVisible(_ item: FeedItem) -> Bool {
        if !engagement.isVisible(item) { return false }
        return kind == .following || engagement.like(for: item.id, isOn: item.isLiked, count: item.likeCount).isOn
    }

    private var key: String { "\(kind)-\(session.me?.handle ?? "")" }

    private func load() async {
        loadedFor = key
        let (api, kind) = (api, kind)
        let fresh = PagedList<FeedItem>(fetch: { cursor in
            switch kind {
            case .liked: try await api.scanLatest(after: cursor) { $0.isLiked }
            case .following: try await api.send(.feed(.following, cursor: cursor))
            }
        }, onPage: engagement.note)
        list = fresh
        await fresh.loadIfNeeded()
    }
}
