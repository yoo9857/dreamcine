import Foundation

/// 앱이 쓰는 객체를 한 번만 만들어 잇는다. 전역 싱글턴 대신 여기서 주입한다.
@MainActor
final class AppContainer {
    let api: APIClient
    let preferences = Preferences()
    let activity: ActivityLog
    let session: SessionStore
    let engagement: EngagementStore
    let inbox: InboxStore
    let alerts = AlertCenter()
    let history: WatchHistory
    let connectivity = Connectivity()
    let router = Router()
    let players: PlayerPool
    let rewards: RewardsStore
    let vip: VipStore
    let downloads = DownloadStore()
    let ads: any RewardedAds

    init(origin: URL, vault: any SessionVault = KeychainVault()) {
        api = APIClient(origin: origin)
        session = SessionStore(api: api, vault: vault)
        history = WatchHistory(owner: session.me?.handle)
        activity = ActivityLog(owner: session.me?.handle, isEnabled: { [preferences] in preferences.recordsActivity })
        engagement = EngagementStore(api: api, preferences: preferences, activity: activity)
        inbox = InboxStore(api: api)
        let rewards = Self.makeRewards(api: api)
        self.rewards = rewards
        vip = VipStore(register: { try await rewards.registerMembership($0) })
        players = PlayerPool(api: api, session: session, history: history, activity: activity, connectivity: connectivity, rewards: rewards, downloads: downloads)
        ads = Self.makeAds(api: api)
    }

    /// 구독 거래를 서버에 등록할 수 있는 사람. 비어 있으면 듣지 않는다.
    var storeListener: String? { rewards.rewards == nil ? nil : session.me?.handle }

    private static func makeRewards(api: APIClient) -> RewardsStore {
        #if DEBUG
        if UserDefaults.standard.bool(forKey: RewardsDemo.key) { return RewardsStore(backend: RewardsDemo()) }
        #endif
        return RewardsStore(api: api)
    }

    private static func makeAds(api: APIClient) -> any RewardedAds {
        #if DEBUG
        // 광고사의 창은 자동 테스트로 끝까지 볼 수 없다. 화면 테스트에서만 다 본 것으로 친다.
        if ProcessInfo.processInfo.environment["ILOG_FAKE_ADS"] != nil { return FakeAds(api: api) }
        #endif
        return AdMobAds()
    }

    /// 주소가 없는 앱은 할 수 있는 일이 없다. 배포 전에 바로 드러나도록 여기서 멈춘다.
    static func live(bundle: Bundle = .main) -> AppContainer {
        var configured = bundle.object(forInfoDictionaryKey: "IlogOrigin") as? String
        #if DEBUG
        // 화면 테스트가 자기 서버를 가리킬 때만 쓴다. 출시 빌드에는 들어가지 않는다.
        if let override = ProcessInfo.processInfo.environment["ILOG_ORIGIN"] { configured = override }
        #endif
        guard let text = configured, let origin = URL(string: text), origin.host() != nil else {
            preconditionFailure("Info.plist 의 IlogOrigin 이 올바르지 않음")
        }
        return AppContainer(origin: origin)
    }

    /// 사람이 바뀌면 그 사람에게 딸린 것을 모두 바꾼다.
    func userChanged(to handle: String?) async {
        inbox.clear()
        players.clear()
        downloads.switchUser(to: handle)
        async let rewards: Void = rewards.switchUser(to: handle)
        async let history: Void = history.switchUser(to: handle)
        async let activity: Void = activity.switchUser(to: handle)
        async let engagement: Void = engagement.switchUser(to: handle)
        if handle != nil { await inbox.refresh() }
        _ = await (history, activity, engagement, rewards)
    }

    // MARK: 알림

    /// iOS 가 뒤에서 잠깐 깨워 준 시간에 새 소식을 확인한다.
    func checkInBackground() async {
        alerts.requestBackgroundRefresh()
        await history.switchUser(to: session.me?.handle)
        await alerts.deliver(await gatherNews(), audience: preferences.audience)
    }

    func becameActive() async {
        // 날짜가 바뀌었거나 다른 기기에서 구독했을 수 있다.
        await rewards.refresh()
        // 결제한 순간 서버에 닿지 못했다면 앱을 다시 켜지 않아도 여기서 이어 보낸다.
        if storeListener != nil { await vip.redeliver() }
        await alerts.refreshPermission()
        alerts.clearBadge()
        alerts.markSeen(await gatherNews(), audience: preferences.audience)
    }

    func enteredBackground() async {
        alerts.requestBackgroundRefresh()
        await alerts.plan(joinedAt: session.me?.createdAt, attendance: session.me == nil ? nil : rewards.rewards?.boostedAttendance, unfinished: history.resumable.first)
    }

    /// 하나를 못 가져와도 나머지로 알린다.
    private func gatherNews() async -> AlertPlanner.News {
        async let popular = try? api.send(.feed(.popular, cursor: nil)).items
        var news = AlertPlanner.News()
        if session.me != nil {
            async let notifications = try? api.send(.notifications(cursor: nil)).items
            async let unread = try? api.send(.unreadMessages).count
            news.notifications = await notifications ?? []
            news.unreadMessages = await unread ?? 0
        }
        news.popular = await popular ?? []
        news.finished = Set(history.entries.filter(\.isCompleted).map(\.id))
        return news
    }
}
