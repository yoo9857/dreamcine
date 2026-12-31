import Foundation
import Observation

/// 곧 볼 것 같은 작품의 첫 장면을 미리 받아 둔다. 재생을 누르면 이미 준비된 재생기를 넘겨준다.
@MainActor @Observable
final class PlayerPool {
    @ObservationIgnored private var warm: (id: String, player: PlayerModel)?
    @ObservationIgnored private var infos: [String: (playback: Playback, at: Date)] = [:]
    @ObservationIgnored private var asking: Set<String> = []
    private let api: APIClient
    private let factory: PlayerFactory
    private let connectivity: Connectivity

    /// 이어볼 위치가 담겨 있어 오래 두면 어긋난다.
    private static let infoLifetime: TimeInterval = 120
    /// 받아 둔 회차를 틀기 전에 서버를 기다려 주는 시간.
    nonisolated private static let patience: Duration = .seconds(1.5)

    init(api: APIClient, session: SessionStore, history: WatchHistory, activity: ActivityLog, connectivity: Connectivity, rewards: RewardsStore, downloads: DownloadStore) {
        self.api = api
        self.connectivity = connectivity
        factory = PlayerFactory(api: api, session: session, history: history, activity: activity, rewards: rewards, downloads: downloads)
    }

    /// 화면에 보이는 카드. 재생 주소(약 0.3KB)만 미리 묻는다.
    func hint(_ id: String) async {
        guard !connectivity.isConstrained, asking.insert(id).inserted else { return }
        defer { asking.remove(id) }
        if let known = infos[id], known.at.timeIntervalSinceNow > -Self.infoLifetime { return }
        if let playback = try? await api.send(.playback(id)) { infos[id] = (playback, .now) }
    }

    /// 홈의 대표작처럼 누를 가능성이 가장 높은 하나만 영상까지 받아 둔다. 데이터를 아끼는 중이면 하지 않는다.
    func prepare(_ ref: EpisodeRef) async {
        guard warm?.id != ref.id, connectivity.allowsPreloading else { return }
        let player = factory.make(for: ref) { ref }
        warm = (ref.id, player)
        await player.load(title: ref.title ?? "", resumeAt: factory.resumePoint(for: ref.id), autoplay: false, known: await info(ref.id))
    }

    /// 준비된 것이 있으면 그것을, 없으면 새 재생기를 준다.
    func player(for ref: EpisodeRef, describe: @escaping () -> EpisodeRef) -> PlayerModel {
        if let warm, warm.id == ref.id {
            self.warm = nil
            if case .failed = warm.player.phase {} else {
                warm.player.reporter.onWatched = factory.recorder(for: ref.id, describe: describe)
                return warm.player
            }
        }
        return factory.make(for: ref, describe: describe)
    }

    /// 소리 없이 되풀이되는 훑어보기용.
    func preview(for ref: EpisodeRef) -> PlayerModel {
        let player = factory.make(for: ref) { ref }
        (player.isPreview, player.isMuted, player.isLooping) = (true, true, true)
        return player
    }

    /// 훑어보던 영상을 그대로 넘겨, 누른 순간부터 끊김 없이 이어 보게 한다.
    func adopt(_ player: PlayerModel) {
        player.isPreview = false
        player.isMuted = false
        player.isLooping = false
        warm = (player.episodeID, player)
    }

    func start(_ player: PlayerModel, title: String) async {
        if player.phase == .ready || player.phase == .loading { player.play() } else {
            await player.load(title: title, resumeAt: factory.resumePoint(for: player.episodeID), known: await info(player.episodeID))
        }
    }

    /// 넘겨 보는 화면이 몇 편 앞까지 준비할지. VIP 는 한 편 더 받아 둔다.
    var lookahead: Int { factory.rewards.isVip && connectivity.allowsPreloading ? 3 : 2 }

    /// 회차를 열었으면 열기 전에 받아 둔 정보를 버린다.
    func forget(_ id: String) { infos[id] = nil }

    /// 로그인한 사람이 바뀌면 이어보기 위치와 볼 수 있는 등급이 달라진다.
    func clear() { (warm, infos) = (nil, [:]) }

    /// 받아 둔 회차라도 인터넷이 되면 서버에 먼저 물어, 다른 기기에서 보던 위치를 이어받는다. 늦으면 기다리지 않는다.
    private func info(_ id: String) async -> Playback? {
        if let known = takeInfo(id) { return known }
        guard factory.rewards.canPlayDownloads, let saved = factory.downloads.episode(id)?.playback else { return nil }
        guard connectivity.isOnline else { return saved }
        return await withTaskGroup(of: Playback?.self) { group in
            group.addTask { [api] in try? await api.send(.playback(id)) }
            group.addTask { try? await Task.sleep(for: Self.patience); return nil }
            let first = await group.next() ?? nil
            group.cancelAll()
            return first ?? saved
        }
    }

    private func takeInfo(_ id: String) -> Playback? {
        guard let known = infos.removeValue(forKey: id), known.at.timeIntervalSinceNow > -Self.infoLifetime else { return nil }
        return known.playback
    }
}
