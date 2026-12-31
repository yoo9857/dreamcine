import SwiftUI

struct HomeView: View {
    @Environment(\.api) private var api
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(WatchHistory.self) private var history
    @State private var model: HomeModel?
    @State private var isAtTop = true

    var body: some View {
        ScrollView {
            if let model { content(model) }
        }
        .ignoresSafeArea(edges: .top)
        .seamlessTopEdge(isHidden: isAtTop)
        .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y < 240 } action: { _, atTop in isAtTop = atTop }
        .scrollIndicators(.hidden)
        .refreshable { [model] in await Task { await model?.reload() }.value }
        .mainTopBarWithLogo()
        .onAppear(perform: prepare)
        .task(id: session.me?.handle) {
            prepare()
            await model?.loadIfStale()
        }
    }

    /// 계정이 바뀌면 좋아요 표시와 팔로잉 목록이 모두 달라지므로 새로 만든다. 그 외에는 그대로 둔다.
    private func prepare() {
        guard model == nil || model?.owner != session.me?.handle else { return }
        let fresh = HomeModel(owner: session.me?.handle, api: api, engagement: engagement)
        if let model { fresh.kind = model.kind }
        model = fresh
        if fresh.phase == .loaded { Speed.reportSinceLaunch("홈 첫 내용(보관본)") }
    }

    private func content(_ model: HomeModel) -> some View {
        LazyVStack(spacing: 30) {
            let visible = model.popular.filter(engagement.isVisible)
            switch model.phase {
            case .loading: HeroSkeleton()
            case .failed(let error): FailureView(error: error) { await model.reload() }.padding(.top, 160)
            case .loaded: if !visible.isEmpty { HeroCarousel(items: Array(visible.prefix(5))) }
            }

            let resumable = history.resumable
            if !resumable.isEmpty {
                VStack(spacing: 14) {
                    SectionHeader(title: "이어보기")
                    Shelf { ForEach(resumable.prefix(10)) { WorkTile(entry: $0, place: "resume").frame(width: 190) } }
                }
            }

            if visible.count >= 5 { RankShelf(items: Array(visible.prefix(10))) }

            let shorts = visible.filter(\.isShortForm)
            if shorts.count >= 3 {
                VStack(spacing: 14) {
                    SectionHeader(title: "세로로 즐기는 숏폼")
                    Shelf { ForEach(shorts) { WorkTile(item: $0, place: "short", ratio: 9 / 16).frame(width: 150) } }
                }
            }

            let creators = model.creators.filter { !engagement.blocked.contains($0.handle) }
            if creators.count >= 4 { CreatorShelf(creators: creators) }

            WorksSection(model: model)
        }
        .padding(.bottom, 32)
    }
}
