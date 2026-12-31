import SwiftUI

/// 바로보기. 위쪽 탭으로 형식을 고르고, 훑으면 보고 있는 작품이 저절로 움직인다.
struct QuickWatchView: View {
    @Environment(\.api) private var api
    @Environment(EngagementStore.self) private var engagement
    @Environment(PlayerPool.self) private var players
    @Environment(Connectivity.self) private var connectivity
    @Environment(\.scenePhase) private var scenePhase
    @State private var model: QuickWatchModel?
    @State private var selection: QuickCategory? = .all
    @State private var isOnScreen = false

    var body: some View {
        ZStack {
            if let model {
                pager(model)
                    .safeAreaInset(edge: .top, spacing: 0) { QuickWatchHeader(categories: model.categories, selection: $selection) }
            }
        }
        .toolbar(.hidden, for: .navigationBar)
        .task {
            let model = model ?? QuickWatchModel(api: api, engagement: engagement, pool: players, connectivity: connectivity)
            self.model = model
            await model.start()
        }
        .onAppear { isOnScreen = true }
        .onDisappear {
            isOnScreen = false
            model?.stop()
        }
        .onChange(of: scenePhase) { if scenePhase != .active { model?.stop() } }
    }

    /// 형식마다 한 쪽씩. 좌우로 밀어 넘기고, 쪽마다 보던 자리를 기억한다.
    private func pager(_ model: QuickWatchModel) -> some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(model.categories) { category in
                    QuickWatchPage(category: category, model: model, isCurrent: isOnScreen && scenePhase == .active && category == (selection ?? .all))
                        .containerRelativeFrame(.horizontal)
                        .id(category)
                }
            }
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.paging)
        .scrollPosition(id: $selection)
        .scrollIndicators(.hidden)
        .sensoryFeedback(.selection, trigger: selection)
    }
}
