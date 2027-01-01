import Foundation
import Observation

/// 포인트와 VIP 상태에 대한 유일한 답. 제도가 꺼져 있으면 `rewards` 가 비고, 앱은 지금까지처럼 동작한다.
@MainActor @Observable
final class RewardsStore {
    private(set) var rewards: Rewards? { didSet { if rewards != oldValue { remember() } } }
    /// 마지막으로 확인한 구독의 끝. 인터넷이 없을 때 받아 둔 회차를 틀어도 되는지 본다.
    private(set) var vipUntil: Date?
    private var owner: String?
    private var isBusy = false
    private var isSwitching = false

    private let backend: any RewardsBackend
    private let defaults: UserDefaults
    private let memory: RewardsMemory

    init(backend: any RewardsBackend, defaults: UserDefaults = .standard) {
        self.backend = backend
        self.defaults = defaults
        memory = RewardsMemory(defaults: defaults)
    }

    convenience init(api: APIClient, defaults: UserDefaults = .standard) { self.init(backend: RewardsServer(api: api), defaults: defaults) }

    /// 기기 안의 체험판인가. 로그인하지 않아도 눌러 볼 수 있다.
    var isDemo: Bool { !(backend is RewardsServer) }

    /// 저장해 둔 값으로 그릴 때도 기한이 지났으면 VIP 가 아니다.
    var isVip: Bool { rewards.map { $0.vip.isActive && ($0.vip.expiresAt ?? .distantFuture) > .now } ?? false }

    /// VIP 를 권해도 되는가. 서버가 App Store 결제를 확인할 수 없으면 팔지 않는다.
    var offersVip: Bool { rewards.map { !$0.vip.isActive && $0.stores.appStore } ?? false }

    /// 제도가 켜져 있는지 한 번이라도 답을 들었는가.
    private(set) var hasAnswered = false

    func refresh() async {
        defer { hasAnswered = true }
        do {
            rewards = try await backend.rewards()
        } catch let error as APIError where error.code == .notFound {
            rewards = nil
        } catch {
            // 잠깐 못 받은 것이면 알고 있던 값을 그대로 둔다. 다음에 다시 받는다.
            Log.session.notice("포인트 갱신 보류")
        }
    }

    func switchUser(to handle: String?) async {
        isSwitching = true
        owner = handle
        rewards = memory.load(for: handle)
        isSwitching = false
        vipUntil = handle.flatMap { defaults.object(forKey: Self.vipKey($0)) as? Date }
        await refresh()
    }

    var canPlayDownloads: Bool { isVip || (rewards == nil && (vipUntil ?? .distantPast) > .now) }

    private func remember() {
        guard !isSwitching else { return }
        memory.save(rewards, for: owner)
        guard let owner, let vip = rewards?.vip else { return }
        vipUntil = vip.isActive ? vip.expiresAt : nil
        defaults.set(vipUntil, forKey: Self.vipKey(owner))
    }

    private static func vipKey(_ owner: String) -> String { "ilog.vipUntil.\(owner)" }

    /// 결과를 보여 주는 연출이 끝난 뒤에 합계를 바꿀 때 쓴다.
    func apply(_ latest: Rewards) { rewards = latest }

    func claimAttendance() async throws -> Int {
        let claim = try await backend.claimAttendance()
        rewards = claim.rewards
        return claim.points
    }

    func claim(_ mission: Mission.Kind) async throws -> Int {
        let claim = try await backend.claim(mission)
        rewards = claim.rewards
        return claim.points
    }

    /// 제도가 꺼져 있거나 로그인하지 않았으면 세지 않는다.
    func watched(_ episodeID: String, seconds: Double, isFromHome: Bool) {
        guard rewards != nil, let viewer = owner ?? (isDemo ? "guest" : nil) else { return }
        Task { await backend.watched(episodeID, seconds: seconds, isFromHome: isFromHome, by: viewer) }
    }

    /// 어느 칸에 멈출지는 서버가 이미 정했다. 합계는 바퀴가 멈춘 뒤 `apply` 로 바꾼다.
    func spinRoulette() async throws -> RewardClaim { try await backend.spinRoulette() }

    /// 무료 편수를 먼저 쓰고, 없으면 포인트로 연다. 두 번 눌러도 한 번만 보낸다.
    func unlock(_ episodeID: String) async throws -> EpisodeUnlock? {
        guard !isBusy else { return nil }
        isBusy = true
        defer { isBusy = false }
        let result = try await backend.unlock(episodeID)
        rewards = result.rewards
        return result
    }

    func registerMembership(_ signedTransaction: String) async throws { rewards = try await backend.register(signedTransaction) }

    func history(cursor: String?) async throws -> Page<PointHistoryEntry> { try await backend.history(cursor: cursor) }

    /// 광고 보상은 광고사가 우리 서버에 알려 줄 때 쌓인다. 몇 초 늦을 수 있어 잠시 기다려 본다.
    func waitForAdReward(after count: Int, tries: Int = 8, pause: Duration = .seconds(1)) async -> Bool {
        await backend.adFinished()
        for _ in 0..<tries {
            await refresh()
            if let now = rewards?.ads.watchedToday, now != count { return true }
            try? await Task.sleep(for: pause)
            if Task.isCancelled { return false }
        }
        return false
    }
}
