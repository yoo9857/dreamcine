#if DEBUG
import Foundation

/// 서버에 포인트 제도를 켜기 전에 화면을 만져 보는 체험판. 이 기기에만 저장하고 출시 빌드에는 들어가지 않는다.
/// 켜기: `xcrun simctl spawn booted defaults write kr.signpost.ilog ilog.demoRewards -bool YES`
actor RewardsDemo: RewardsBackend {
    static let key = "ilog.demoRewards"

    private struct State: Codable {
        var balance = 40, freeLeft = 10, streak = 2, adsWatched = 0
        var attendedDay = "", spunDay = "", adsDay = ""
        var opened: Set<String> = []
        var history: [PointHistoryEntry] = []
    }

    private static let points = [10, 10, 20, 20, 30, 30, 100]
    private static let slots: [Roulette.Slot] = [(10, 40), (50, 10), (20, 30), (100, 4), (30, 15), (300, 1)].map { Roulette.Slot(points: $0.0, percent: $0.1) }
    private var state: State
    private let file = URL.applicationSupportDirectory.appending(path: "rewards-demo.json")

    init() { state = (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode(State.self, from: $0) } ?? State() }

    func rewards() -> Rewards {
        let today = RewardsMemory.day()
        return Rewards(balance: state.balance, freeEpisodesLeft: state.freeLeft, episodeCost: 100,
                       attendance: Attendance(points: Self.points, streakDay: state.streak, claimedToday: state.attendedDay == today),
                       roulette: Roulette(slots: Self.slots, spunToday: state.spunDay == today),
                       ads: AdMission(isAvailable: true, points: 50, watchedToday: state.adsDay == today ? state.adsWatched : 0, dailyMax: 10),
                       vip: VipStatus(isActive: false, expiresAt: nil, willRenew: false), storeAccountToken: UUID())
    }

    func claimAttendance() -> RewardClaim {
        let today = RewardsMemory.day()
        guard state.attendedDay != today else { return RewardClaim(points: 0, slotIndex: nil, rewards: rewards()) }
        if state.streak >= Self.points.count { state.streak = 0 }
        let points = Self.points[state.streak]
        (state.streak, state.attendedDay) = (state.streak + 1, today)
        add(points, .attendance)
        return RewardClaim(points: points, slotIndex: nil, rewards: rewards())
    }

    func spinRoulette() -> RewardClaim {
        guard state.spunDay != RewardsMemory.day() else { return RewardClaim(points: 0, slotIndex: nil, rewards: rewards()) }
        state.spunDay = RewardsMemory.day()
        var roll = Int.random(in: 0..<100)
        let index = Self.slots.firstIndex { roll -= $0.percent; return roll < 0 } ?? 0
        add(Self.slots[index].points, .roulette)
        return RewardClaim(points: Self.slots[index].points, slotIndex: index, rewards: rewards())
    }

    func unlock(_ episodeID: String) -> EpisodeUnlock {
        var spent = EpisodeUnlock.Spent.none
        if !state.opened.contains(episodeID) {
            if state.freeLeft > 0 { (state.freeLeft, spent) = (state.freeLeft - 1, .free) } else if state.balance >= 100 { spent = .points; add(-100, .unlock) } else {
                return EpisodeUnlock(isOpen: false, spent: .none, rewards: rewards())
            }
            state.opened.insert(episodeID)
            save()
        }
        return EpisodeUnlock(isOpen: true, spent: spent, rewards: rewards())
    }

    func register(_ signedTransaction: String) -> Rewards { rewards() }
    func history(cursor: String?) -> Page<PointHistoryEntry> { Page(items: state.history, nextCursor: nil) }

    func adFinished() {
        let today = RewardsMemory.day()
        (state.adsWatched, state.adsDay) = (state.adsDay == today ? state.adsWatched + 1 : 1, today)
        add(50, .ad)
    }

    private func add(_ amount: Int, _ kind: PointHistoryEntry.Kind) {
        state.balance += amount
        state.history.insert(PointHistoryEntry(id: UUID().uuidString, kind: kind, amount: amount, createdAt: .now, episode: nil), at: 0)
        save()
    }

    private func save() { try? JSONEncoder().encode(state).write(to: file, options: .atomic) }
}
#endif
