import SwiftUI

struct ReelPager: View {
    let model: RecommendModel
    @Environment(EngagementStore.self) private var engagement
    @State private var current: String?

    var body: some View {
        GeometryReader { proxy in
            let height = proxy.size.height + proxy.safeAreaInsets.top + proxy.safeAreaInsets.bottom
            ScrollViewReader { reader in
                ScrollView {
                    LazyVStack(spacing: 0) {
                        ForEach(model.entries.filter { engagement.isVisible($0.item) }) { entry in
                            ReelPage(entry: entry, model: model, insets: proxy.safeAreaInsets)
                                .frame(width: proxy.size.width, height: height)
                        }
                    }
                    .scrollTargetLayout()
                }
                .scrollTargetBehavior(.paging)
                .scrollPosition(id: $current)
                .scrollIndicators(.hidden)
                .seamlessTopEdge(isHidden: true)
                .ignoresSafeArea()
                // 화면이 돌면 한 쪽의 높이가 달라져 두 작품 사이에 걸친다. 보던 작품으로 다시 맞춘다.
                .onChange(of: height) {
                    Task {
                        try? await Task.sleep(for: .milliseconds(50))
                        if let id = model.currentID { reader.scrollTo(id, anchor: .top) }
                    }
                }
            }
        }
        .overlay { status }
        .onChange(of: current) { _, id in if let id { model.focus(id) } }
        .sensoryFeedback(.selection, trigger: current)
    }

    @ViewBuilder private var status: some View {
        if model.entries.isEmpty {
            switch model.list.phase {
            case .idle, .loading: ProgressView().controlSize(.large).tint(.white)
            case .failed(let error): FailureView(error: error) { await model.start() }
            case .loaded:
                PromptView(symbol: "film.fill", title: model.mode == .following ? "아직 팔로우한 작품이 없어요" : "아직 작품이 없어요",
                           message: model.mode == .following ? "추천에서 마음에 드는 크리에이터를 팔로우해 보세요." : "새 작품이 올라오면 바로 볼 수 있어요.")
            }
        }
    }
}
