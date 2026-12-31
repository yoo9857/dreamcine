import Foundation
import Testing
@testable import Ilog

/// 홈이 빨리 뜨게 하는 규칙. 하나라도 깨지면 앱이 다시 느려진다.
@MainActor
struct HomeStartupTests {
    nonisolated private static let feed = try! String(decoding: Fixture.data("feed"), as: UTF8.self)
    private let file = URL.temporaryDirectory.appending(path: "\(UUID().uuidString).json")
    private func home(_ api: APIClient, owner: String?) -> HomeModel {
        HomeModel(owner: owner, api: api, engagement: EngagementStore(api: api, preferences: Preferences(defaults: UserDefaults(suiteName: UUID().uuidString)!), defaults: UserDefaults(suiteName: UUID().uuidString)!), snapshotFile: file)
    }

    private func waitForSnapshot(of owner: String) async throws {
        for _ in 0..<100 where FeedSnapshot.load(owner: owner, from: file) == nil { try await Task.sleep(for: .milliseconds(10)) }
    }

    @Test func comingBackDoesNotLoadAgain() async {
        let server = StubServer { _ in .json(Self.feed) }
        let model = home(server.client(), owner: UUID().uuidString)
        await model.loadIfStale()
        let count = server.requests.count
        await model.loadIfStale()
        #expect(count == 2)
        #expect(server.requests.count == count)
    }

    @Test func nextLaunchStartsWithContentEvenOffline() async throws {
        let owner = UUID().uuidString
        await home(StubServer { _ in .json(Self.feed) }.client(), owner: owner).loadIfStale()
        try await waitForSnapshot(of: owner)

        let offline = home(StubServer { _ in .fail(.notConnectedToInternet) }.client(), owner: owner)
        #expect(offline.phase == .loaded)
        #expect(offline.popular.count == 2)
        await offline.loadIfStale()
        #expect(offline.popular.count == 2)
    }

    @Test func anotherAccountNeverSeesTheSavedHome() async throws {
        let owner = UUID().uuidString
        await home(StubServer { _ in .json(Self.feed) }.client(), owner: owner).loadIfStale()
        try await waitForSnapshot(of: owner)
        #expect(FeedSnapshot.load(owner: nil, from: file) == nil)
        #expect(FeedSnapshot.load(owner: "someone-else", from: file) == nil)
    }

    @Test func savedItemsSurviveEncoding() throws {
        let items = try Fixture.decode(Page<FeedItem>.self, "feed").items
        #expect(try JSONDecoder().decode([FeedItem].self, from: JSONEncoder().encode(items)) == items)
    }
}
