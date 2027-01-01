import Foundation
import Testing
@testable import Ilog

@MainActor
struct RewardsStoreTests {
    private func defaults() -> UserDefaults { UserDefaults(suiteName: UUID().uuidString)! }

    @Test func staysOffWhenTheServerHasNoRewards() async {
        let store = RewardsStore(api: StubServer { _ in .fault(404, "E_NOT_FOUND") }.client(), defaults: defaults())
        await store.refresh()
        #expect(store.rewards == nil)
        #expect(store.hasAnswered)
        #expect(!store.isVip)
    }

    @Test func aBadConnectionKeepsWhatWeKnew() async {
        let calls = Counter()
        let store = RewardsStore(api: StubServer { _ in calls.next() == 1 ? .json(RewardsFixture.json(balance: 70)) : .fault(500, "E_INTERNAL") }.client(retry: RetryPolicy(maxAttempts: 1)), defaults: defaults())
        await store.refresh()
        await store.refresh()
        #expect(store.rewards?.balance == 70)
    }

    @Test func rouletteTotalWaitsForTheWheel() async throws {
        let store = RewardsStore(api: StubServer { $0.path.hasSuffix("roulette") ? .json(#"{"points":300,"slotIndex":5,"rewards":\#(RewardsFixture.json(balance: 300, spun: true))}"#) : .json(RewardsFixture.json()) }.client(), defaults: defaults())
        await store.refresh()
        let claim = try await store.spinRoulette()
        #expect(claim.slotIndex == 5)
        #expect(store.rewards?.balance == 0)
        store.apply(claim.rewards)
        #expect(store.rewards?.balance == 300)
    }

    @Test func waitsUntilTheAdNetworkConfirms() async {
        let calls = Counter()
        let store = RewardsStore(api: StubServer { _ in .json(RewardsFixture.json(balance: calls.next() >= 3 ? 50 : 0, watched: calls.value >= 3 ? 1 : 0)) }.client(), defaults: defaults())
        #expect(await store.waitForAdReward(after: 0, pause: .milliseconds(1)))
        #expect(store.rewards?.balance == 50)
    }

    @Test func savedVideosPlayOfflineOnlyUntilTheSubscriptionEnds() async {
        let defaults = defaults()
        let soon = Date.now.addingTimeInterval(86_400).formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true))
        let online = RewardsStore(api: StubServer { _ in .json(RewardsFixture.json(vipUntil: soon)) }.client(), defaults: defaults)
        await online.switchUser(to: "me")
        #expect(online.canPlayDownloads)

        let offline = RewardsStore(api: StubServer { _ in .fail(.notConnectedToInternet) }.client(), defaults: defaults)
        await offline.switchUser(to: "me")
        #expect(offline.canPlayDownloads)
        await offline.switchUser(to: "someone")
        #expect(!offline.canPlayDownloads)

        let ended = RewardsStore(api: StubServer { _ in .json(RewardsFixture.json()) }.client(), defaults: defaults)
        await ended.switchUser(to: "me")
        #expect(!ended.canPlayDownloads)
        await offline.switchUser(to: "me")
        #expect(!offline.canPlayDownloads)
    }

    @Test func aSavedSubscriptionThatHasEndedIsNotVip() async {
        let defaults = defaults()
        let ended = Date.now.addingTimeInterval(-60).formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true))
        let store = RewardsStore(api: StubServer { _ in .json(RewardsFixture.json(vipUntil: ended)) }.client(), defaults: defaults)
        await store.switchUser(to: "me")
        #expect(!store.isVip)
        #expect(!store.canPlayDownloads)
    }

    @Test func showsTodaysLastValueBeforeTheServerAnswers() async {
        let defaults = defaults()
        let online = RewardsStore(api: StubServer { _ in .json(RewardsFixture.json(balance: 70)) }.client(), defaults: defaults)
        await online.switchUser(to: "me")
        let memory = RewardsMemory(defaults: defaults)
        #expect(memory.load(for: "me")?.balance == 70)
        #expect(memory.load(for: "someone") == nil)
        // 날짜가 바뀌면 출석과 룰렛이 달라지므로 쓰지 않는다.
        #expect(memory.load(for: "me", now: .now.addingTimeInterval(86_400)) == nil)
        let offline = RewardsStore(api: StubServer { _ in .fail(.notConnectedToInternet) }.client(), defaults: defaults)
        await offline.switchUser(to: "me")
        #expect(offline.rewards?.balance == 70)
    }

    @Test func theNewMemberBonusEndsOnTime() throws {
        let start = Date(timeIntervalSince1970: 1_798_729_200)
        let end = start.addingTimeInterval(3 * 86_400).formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true))
        let rewards = try JSONDecoder.ilog.decode(Rewards.self, from: Data(RewardsFixture.json(boostUntil: end).utf8))
        #expect(rewards.worth(20, now: start) == 40)
        #expect(rewards.worth(20, daysAhead: 2, now: start) == 40)
        #expect(rewards.worth(20, daysAhead: 3, now: start) == 20)
        #expect(rewards.boost?.daysLeft(now: start) == 3)
        #expect(try RewardsFixture.rewards().worth(20) == 20)
    }

    @Test func bonusesThisVersionDoesNotKnowAreKeptApart() throws {
        let rewards = try RewardsFixture.rewards()
        #expect(rewards.missions.map(\.kind) == [.watchToday, .homeDrama, .unknown])
        #expect(rewards.missions.map(\.isDone) == [true, false, false])
    }

    @Test func vipIsNotSoldWhereTheServerCannotCheckIt() async {
        let closed = RewardsStore(api: StubServer { _ in .json(RewardsFixture.json(sellsVip: false)) }.client(), defaults: defaults())
        await closed.refresh()
        #expect(!closed.offersVip)
        let open = RewardsStore(api: StubServer { _ in .json(RewardsFixture.json()) }.client(), defaults: defaults())
        await open.refresh()
        #expect(open.offersVip)
    }

    @Test func theRewardDayFollowsKorea() {
        #expect(RewardsMemory.day(Date(timeIntervalSince1970: 1_798_729_199)) == "2026-12-31")
        #expect(RewardsMemory.day(Date(timeIntervalSince1970: 1_798_729_200)) == "2027-01-01")
    }

    @Test(arguments: [(0, 2), (40, 2), (50, 1), (99, 1), (100, 0), (340, 0)]) func countsAdsToTheNextEpisode(balance: Int, ads: Int) throws {
        #expect(try RewardsFixture.rewards(balance: balance).adsUntilNextEpisode == ads)
    }

    @Test(arguments: 0..<6) func theWheelStopsOnTheChosenSlot(index: Int) {
        for start in [0.0, 95, 2_345] {
            let end = RouletteWheel.landing(on: index, of: 6, from: start, turns: 6)
            #expect(end - start >= 6 * 360 && end - start < 7 * 360)
            // 바늘은 위쪽(0도)에 있다. 바퀴를 거꾸로 되돌려 그 아래의 칸을 센다.
            let under = (360 - end.truncatingRemainder(dividingBy: 360)).truncatingRemainder(dividingBy: 360)
            #expect(Int(under / 60) == index)
        }
    }
}

final class Counter: @unchecked Sendable {
    private let lock = NSLock()
    private var count = 0
    var value: Int { lock.withLock { count } }
    func next() -> Int { lock.withLock { count += 1; return count } }
}
