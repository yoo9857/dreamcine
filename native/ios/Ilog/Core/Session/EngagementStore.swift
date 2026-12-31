import Foundation
import Observation

/// 좋아요, 팔로우, 차단을 모든 화면이 함께 본다. 한 화면에서 누르면 다른 화면도 바뀐다.
/// 먼저 화면을 바꾸고, 서버가 거절하면 되돌린다.
@MainActor @Observable
final class EngagementStore {
    struct Like: Equatable { var isOn: Bool; var count: Int }

    private(set) var blocked: Set<String> = []
    private var likes: [String: Like] = [:]
    private var follows: [String: Bool] = [:]
    private var likedCreators: Set<String> = []
    private var popularTop: [String] = []
    /// 요청이 끝나기 전에 또 누르면 순서가 뒤집힐 수 있어 하나씩만 보낸다.
    private var inFlight: Set<String> = []

    private let api: APIClient
    private let defaults: UserDefaults
    private let preferences: Preferences
    private let activity: ActivityLog?
    private var owner: String?

    init(api: APIClient, preferences: Preferences, activity: ActivityLog? = nil, defaults: UserDefaults = .standard) {
        self.api = api
        self.preferences = preferences
        self.activity = activity
        self.defaults = defaults
    }

    /// 계정이 바뀌면 이전 사람의 상태를 버린다.
    func switchUser(to handle: String?) async {
        guard handle != owner else { return }
        owner = handle
        likes = [:]
        follows = [:]
        likedCreators = []
        blocked = Set(handle.flatMap { defaults.stringArray(forKey: Self.blockedKey($0)) } ?? [])
        guard handle != nil else { return }
        // 팔로우 여부를 알려주는 API 가 아직 없어, 팔로잉 피드에 나온 크리에이터로 채운다.
        if let page = try? await api.send(.feed(.following, cursor: nil)), handle == owner {
            for item in page.items where follows[item.creator.handle] == nil { follows[item.creator.handle] = true }
        }
    }

    // MARK: 좋아요

    func like(for episodeID: String, isOn: Bool = false, count: Int) -> Like {
        likes[episodeID] ?? Like(isOn: isOn, count: count)
    }

    func note(_ items: [FeedItem]) {
        for item in items where !inFlight.contains("like-\(item.id)") {
            likes[item.id] = Like(isOn: item.isLiked, count: item.likeCount)
            if item.isLiked { likedCreators.insert(item.creator.handle) }
        }
    }

    func toggleLike(_ episodeID: String, current: Like) async throws {
        try await exclusively("like-\(episodeID)") {
            let next = Like(isOn: !current.isOn, count: max(0, current.count + (current.isOn ? -1 : 1)))
            likes[episodeID] = next
            do {
                let result = try await api.send(.like(episodeID, on: next.isOn))
                if next.isOn { activity?.record(.liked) }
                if let count = result.likeCount { likes[episodeID] = Like(isOn: next.isOn, count: count) }
            } catch {
                likes[episodeID] = current
                throw error
            }
        }
    }

    // MARK: 팔로우

    func isFollowing(_ handle: String) -> Bool { follows[handle] ?? false }

    func toggleFollow(_ handle: String) async throws {
        try await exclusively("follow-\(handle)") {
            let before = follows[handle]
            let next = !(before ?? false)
            follows[handle] = next
            do {
                _ = try await api.send(.follow(handle, on: next))
            } catch let error as APIError where error.code == (next ? .socialAlreadyFollowing : .socialNotFollowing) {
                // 다른 기기에서 이미 바꿔 둔 것이므로 원하는 상태와 같다.
            } catch {
                follows[handle] = before
                throw error
            }
        }
    }

    /// 목록에 보여도 되는 작품인가. 차단한 사람의 것과 고른 관람 연령보다 높은 등급은 어디에도 나오지 않는다.
    func isVisible(_ item: FeedItem) -> Bool { !blocked.contains(item.creator.handle) && preferences.audience.allows(item.ageRating) }

    /// 인기 상위 세 작품의 순위. 인기 피드의 첫 쪽을 받은 곳이 알려 준다.
    func popularRank(of episodeID: String) -> Int? { popularTop.firstIndex(of: episodeID).map { $0 + 1 } }

    func notePopular(_ items: [FeedItem]) {
        let top = items.prefix(3).map(\.id)
        if top != popularTop { popularTop = top }
    }

    /// 추천이 쓰는 취향. 이 기기에서만 셈한다.
    func taste(history: [HistoryEntry]) -> Taste {
        Taste(following: Set(follows.filter(\.value).keys), likedCreators: likedCreators, history: preferences.recordsActivity ? history : [],
              genreWorks: preferences.genreWorks, formats: preferences.taste?.formats ?? [])
    }

    // MARK: 차단

    func setBlocked(_ handle: String, _ on: Bool) async throws {
        try await exclusively("block-\(handle)") {
            _ = try await api.send(.block(handle, on: on))
            if on {
                blocked.insert(handle)
                follows[handle] = false
            } else {
                blocked.remove(handle)
            }
            if let owner { defaults.set(blocked.sorted(), forKey: Self.blockedKey(owner)) }
        }
    }

    private static func blockedKey(_ owner: String) -> String { "ilog.blocked.\(owner)" }

    private func exclusively(_ key: String, _ work: () async throws -> Void) async throws {
        guard inFlight.insert(key).inserted else { return }
        defer { inFlight.remove(key) }
        try await work()
    }
}
