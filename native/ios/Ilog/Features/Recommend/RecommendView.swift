import SwiftUI

struct RecommendView: View {
    @Environment(\.api) private var api
    @Environment(SessionStore.self) private var session
    @Environment(Preferences.self) private var preferences
    @Environment(EngagementStore.self) private var engagement
    @Environment(WatchHistory.self) private var history
    @Environment(PlayerPool.self) private var players
    @Environment(Router.self) private var router
    @Environment(\.scenePhase) private var scenePhase
    @State private var mode: RecommendModel.Mode = .forYou
    @State private var models: [RecommendModel.Mode: RecommendModel] = [:]
    @State private var owner: String?
    @State private var taste: TasteProfile?

    private struct PrepareKey: Equatable { let mode: RecommendModel.Mode; let owner: String?; let taste: TasteProfile? }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            if preferences.taste == nil {
                TasteSurvey { preferences.taste = $0 }.transition(.opacity)
            } else if mode == .following, session.me == nil {
                PromptView(symbol: "person.2.fill", title: "팔로잉 작품만 모아 보세요", message: "로그인하고 크리에이터를 팔로우하면 여기서 이어 볼 수 있어요.", action: ("로그인", { router.sheet = .signIn }))
            } else if let model = models[mode] {
                ReelPager(model: model).id(mode)
            }
        }
        .mainTopBar(.principal) { ReelModePicker(mode: $mode).opacity(preferences.taste == nil ? 0 : 1).accessibilityHidden(preferences.taste == nil) }
        .toolbar(preferences.taste == nil ? .hidden : .automatic, for: .tabBar)
        .animation(.easeInOut(duration: 0.35), value: preferences.taste == nil)
        .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        .task(id: PrepareKey(mode: mode, owner: session.me?.handle, taste: preferences.taste)) { await prepare() }
        .onAppear { models[mode]?.setVisible(true) }
        .onDisappear { models[mode]?.setVisible(false) }
        .onChange(of: mode) { before, now in
            models[before]?.setVisible(false)
            models[now]?.setVisible(true)
        }
        .onChange(of: scenePhase) { models[mode]?.setVisible(isWatching) }
    }

    private var isWatching: Bool { scenePhase == .active && router.tab == .recommend && router.paths[.recommend, default: []].isEmpty }

    private func prepare() async {
        guard preferences.taste != nil else { return }
        // 사람이나 취향이 바뀌면 순서를 처음부터 다시 정한다.
        if owner != session.me?.handle || taste != preferences.taste {
            models.values.forEach { $0.setVisible(false) }
            (models, owner, taste) = ([:], session.me?.handle, preferences.taste)
        }
        guard models[mode] == nil, mode == .forYou || session.me != nil else { return }
        let model = RecommendModel(mode: mode, owner: owner, api: api, engagement: engagement, history: history, pool: players,
                                   allows: { [preferences] in preferences.audience.allows($0) })
        models[mode] = model
        model.setVisible(isWatching)
        await model.start()
    }
}

private struct ReelModePicker: View {
    @Binding var mode: RecommendModel.Mode

    var body: some View {
        HStack(spacing: 22) {
            ForEach(RecommendModel.Mode.allCases) { option in
                Button { mode = option } label: {
                    Text(option.label).font(.title3.weight(option == mode ? .bold : .semibold)).foregroundStyle(.white.opacity(option == mode ? 1 : 0.55))
                        .overlay(alignment: .bottom) { if option == mode { Capsule().fill(.white).frame(width: 22, height: 3).offset(y: 7) } }
                        .frame(minHeight: 44)
                }
                .accessibilityAddTraits(option == mode ? .isSelected : [])
            }
        }
        .buttonStyle(.plain)
        .shadow(color: .black.opacity(0.4), radius: 5)
        .sensoryFeedback(.selection, trigger: mode)
        .animation(.snappy, value: mode)
    }
}
