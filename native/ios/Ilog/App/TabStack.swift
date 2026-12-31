import SwiftUI

/// 탭마다 따로 가지는 이동 기록. 모든 화면 주소가 여기서 화면으로 바뀐다.
struct TabStack<Root: View>: View {
    let tab: AppTab
    @ViewBuilder let root: Root
    @Environment(Router.self) private var router
    @Namespace private var zoom

    var body: some View {
        NavigationStack(path: Binding(get: { router.paths[tab] ?? [] }, set: { router.paths[tab] = $0 })) {
            root
                .background(Theme.background)
                .navigationDestination(for: Route.self) { route in
                    destination(route).background(Theme.background)
                }
        }
        // 탭 막대의 강조색이 화면 안의 버튼까지 물들이지 않게 한다.
        .tint(Theme.text)
        .environment(\.zoomNamespace, zoom)
    }

    @ViewBuilder private func destination(_ route: Route) -> some View {
        switch route {
        case .watch(let episode): WatchView(episode: episode).zoomDestination(episode.origin)
        case .series(let id, let title, let creator): SeriesView(id: id, title: title, creator: creator)
        case .creator(let user): CreatorView(user: user)
        case .tag(let name): TagView(name: name)
        case .search: SearchView()
        case .inbox: InboxView()
        case .conversation(let id, let other): ConversationView(id: id, other: other)
        case .newMessage(let user): NewMessageView(recipient: user)
        case .library: LibraryView()
        case .settings: SettingsView()
        case .alertSettings: AlertSettingsView()
        case .viewingSettings: ViewingSettingsView()
        case .studio: StudioView()
        case .tierPage: TierPageView()
        case .tierGuide: TierGuideView()
        case .pointHistory: PointHistoryView()
        }
    }
}
