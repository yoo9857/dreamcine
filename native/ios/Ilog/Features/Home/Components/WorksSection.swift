import SwiftUI

/// 홈 아래쪽의 끝없이 이어지는 작품 목록.
struct WorksSection: View {
    @Bindable var model: HomeModel
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router

    var body: some View {
        LazyVStack(spacing: 20) {
            SectionHeader(title: "모든 작품")
            ChipBar(values: [FeedKind.latest, .popular, .following], selection: $model.kind, label: \.label)
            if model.kind == .following, session.me == nil {
                PromptView(symbol: "person.2.fill", title: "좋아하는 크리에이터를 모아 보세요", message: "로그인하고 팔로우하면 새 작품이 여기에 모여요.",
                           action: ("로그인", { router.sheet = .signIn }))
            } else if let list = model.works[model.kind] {
                PagedContent(list: list) {
                    CompactGrid(items: list.items.filter(engagement.isVisible), place: "home-\(model.kind.rawValue)") {
                        await list.loadMore(near: $0)
                    }
                } skeleton: {
                    CompactGridSkeleton()
                } empty: {
                    if model.kind == .following {
                        PromptView(symbol: "person.2.fill", title: "팔로우한 크리에이터가 없어요", message: "마음에 드는 작품의 크리에이터를 팔로우해 보세요.",
                                   action: ("인기 작품 보기", { model.kind = .popular }))
                    } else {
                        PromptView(symbol: "film.fill", title: "아직 작품이 없어요", message: "새 작품이 올라오면 여기에 보여요.")
                    }
                }
                .task(id: model.kind) { await list.loadIfNeeded() }
            }
        }
    }
}
