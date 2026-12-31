import Foundation
import Testing
@testable import Ilog

@MainActor
struct EngagementStoreTests {
    private func defaults() -> UserDefaults { UserDefaults(suiteName: UUID().uuidString)! }

    @Test func likeUsesTheServerCount() async throws {
        let server = StubServer { _ in .json(#"{"likeCount":8,"liked":true}"#) }
        let store = EngagementStore(api: server.client(), preferences: Preferences(defaults: UserDefaults(suiteName: UUID().uuidString)!), defaults: defaults())
        try await store.toggleLike("e", current: .init(isOn: false, count: 3))
        #expect(store.like(for: "e", count: 0) == .init(isOn: true, count: 8))
        #expect(server.requests.first?.method == "PUT")
    }

    @Test func failedLikeRollsBack() async {
        let server = StubServer { _ in .fault(500, "E_INTERNAL") }
        let store = EngagementStore(api: server.client(), preferences: Preferences(defaults: UserDefaults(suiteName: UUID().uuidString)!), defaults: defaults())
        await #expect(throws: APIError.self) { try await store.toggleLike("e", current: .init(isOn: false, count: 3)) }
        #expect(store.like(for: "e", count: 0) == .init(isOn: false, count: 3))
    }

    @Test func alreadyFollowingCountsAsSuccess() async throws {
        let server = StubServer { _ in .fault(409, "E_SOCIAL_ALREADY_FOLLOWING") }
        let store = EngagementStore(api: server.client(), preferences: Preferences(defaults: UserDefaults(suiteName: UUID().uuidString)!), defaults: defaults())
        try await store.toggleFollow("kim")
        #expect(store.isFollowing("kim"))
    }

    @Test func blocksBelongToOneAccount() async throws {
        let server = StubServer { request in request.path.hasSuffix("/feed") ? .json(#"{"items":[],"nextCursor":null}"#) : .json("{}") }
        let store = EngagementStore(api: server.client(), preferences: Preferences(defaults: UserDefaults(suiteName: UUID().uuidString)!), defaults: defaults())
        await store.switchUser(to: "me")
        try await store.setBlocked("bad", true)
        await store.switchUser(to: "other")
        #expect(store.blocked.isEmpty)
        await store.switchUser(to: "me")
        #expect(store.blocked == ["bad"])
    }
}
