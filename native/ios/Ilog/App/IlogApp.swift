import SwiftUI

@main
struct IlogApp: App {
    @State private var container = AppContainer.live()

    var body: some Scene {
        WindowGroup {
            RootView(container: container)
                .environment(\.api, container.api)
                .environment(container.preferences)
                .environment(container.activity)
                .environment(container.session)
                .environment(container.engagement)
                .environment(container.inbox)
                .environment(container.alerts)
                .environment(container.history)
                .environment(container.connectivity)
                .environment(container.router)
                .environment(container.players)
                .environment(container.rewards)
                .environment(container.vip)
                .environment(container.downloads)
                .environment(\.ads, container.ads)
                // 제도가 꺼져 있으면 결제 서비스를 건드리지 않는다. 로그인한 사람이 바뀌면 끝내지 못한 거래를 다시 보낸다.
                .task(id: container.storeListener) { if container.storeListener != nil { await container.vip.listen() } }
                .task { await container.downloads.listen() }
                .preferredColorScheme(.dark)
                .tint(Theme.text)
        }
        .backgroundTask(.urlSession(DownloadStore.sessionID)) {}
        .backgroundTask(.appRefresh(AlertCenter.refreshTask)) { await container.checkInBackground() }
    }
}
