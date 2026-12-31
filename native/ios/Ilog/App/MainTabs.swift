import SwiftUI

struct MainTabs: View {
    let container: AppContainer
    @Environment(SessionStore.self) private var session
    @Environment(InboxStore.self) private var inbox
    @Environment(AlertCenter.self) private var alerts
    @Environment(Router.self) private var router
    @Environment(RewardsStore.self) private var rewards
    @Environment(PlayerPool.self) private var players
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        @Bindable var router = router
        @Bindable var session = session

        TabView(selection: Binding(get: { router.tab }, set: select)) {
            Tab("추천", systemImage: "sparkles", value: AppTab.recommend) { TabStack(tab: .recommend) { RecommendView() } }
            Tab("바로보기", systemImage: "play.rectangle.fill", value: AppTab.quickWatch) { TabStack(tab: .quickWatch) { QuickWatchView() } }
            Tab("홈", systemImage: "house.fill", value: AppTab.home) { TabStack(tab: .home) { HomeView() } }
            Tab("보너스", systemImage: "gift.fill", value: AppTab.bonus) { TabStack(tab: .bonus) { BonusView() } }
            Tab("프로필", systemImage: "person.crop.circle.fill", value: AppTab.profile) { TabStack(tab: .profile) { ProfileView() } }
                .badge(inbox.total)
        }
        .tint(Theme.brandBright)
        .tabViewStyle(.sidebarAdaptable)
        .overlay(alignment: .bottom) { NoticeBanner().padding(.bottom, 72) }
        .sheet(item: $router.sheet) { sheet in
            switch sheet {
            case .signIn: SignInView()
            case .membership: MembershipView()
            case .report(let target): ReportView(target: target)
            case .comments(let id): CommentsSheet(episodeID: id)
            }
        }
        .alert("다시 로그인해 주세요", isPresented: $session.didExpire) {
            Button("로그인") { router.sheet = .signIn }
            Button("나중에", role: .cancel) {}
        } message: {
            Text("보안을 위해 로그인이 해제됐어요.")
        }
        .onOpenURL(perform: router.open)
        // 구독이 바뀌면 미리 받아 둔 재생 정보의 화질과 잠금이 달라진다.
        .onChange(of: rewards.isVip) { players.clear() }
        .onChange(of: alerts.openedLink, initial: true) { _, link in
            guard let link else { return }
            alerts.openedLink = nil
            router.open(link)
        }
        .task { await session.refresh() }
        .task { await session.observeExpirations() }
        .task(id: session.me?.handle) { await container.userChanged(to: session.me?.handle) }
        .task(id: scenePhase) {
            switch scenePhase {
            case .active:
                await container.becameActive()
                await keepInboxFresh()
            case .background: await container.enteredBackground()
            default: break
            }
        }
    }

    /// 앱을 보고 있는 동안만 배지를 새로 고친다.
    private func keepInboxFresh() async {
        while !Task.isCancelled {
            if session.me != nil { await inbox.refresh() }
            try? await Task.sleep(for: .seconds(60))
        }
    }

    /// 이미 고른 탭을 다시 누르면 처음 화면으로 돌아간다.
    private func select(_ tab: AppTab) {
        if tab == router.tab { router.popToRoot() } else { router.tab = tab }
    }
}
