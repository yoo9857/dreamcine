import Foundation

/// 실제로 본 것만 기록한다. 이 기기의 시청 기록과 서버(이어보기, 조회수)에 함께 알린다.
@MainActor
final class WatchReporter {
    struct Watched: Equatable, Sendable { let position: Int; let duration: Int; let isCompleted: Bool }

    var onWatched: (Watched) -> Void
    /// 실제로 본 시간과 끝까지 본 것.
    var onActivity: (ActivityLog.Event) -> Void = { _ in }
    /// 홈에서 연 작품인가. 홈에서 보는 보너스를 셀 때 쓴다.
    var isFromHome = false
    /// 훑어보기의 소리 없는 재생은 본 것으로 치지 않는다.
    var isPaused = false

    private let episodeID: String
    private let api: APIClient
    private let isSignedIn: () -> Bool
    private var meter = WatchMeter()
    /// 미리 받아 두기만 한 영상은 이어볼 위치에 멈춰 있어도 본 것이 아니다.
    private var hasWatched = false

    init(episodeID: String, api: APIClient, isSignedIn: @escaping () -> Bool, onWatched: @escaping (Watched) -> Void) {
        self.episodeID = episodeID
        self.api = api
        self.isSignedIn = isSignedIn
        self.onWatched = onWatched
    }

    func tick(at position: Double, of duration: Int, isPlaying: Bool) {
        guard !isPaused else { return }
        if isPlaying { hasWatched = true }
        for event in meter.tick(at: position, isPlaying: isPlaying) { send(event, duration: duration) }
        // 0.25초마다 적으면 낭비라 10초씩 모아서 넘긴다.
        if meter.unreported >= 10 { reportTime() }
    }

    func save(at position: Double, of duration: Int) {
        if !isPaused { reportTime() }
        guard !isPaused, hasWatched, let event = meter.flush(at: position) else { return }
        send(event, duration: duration)
    }

    func finish(duration: Int) {
        guard !isPaused else { return }
        onWatched(Watched(position: duration, duration: duration, isCompleted: true))
        reportTime()
        onActivity(.completed)
        if isSignedIn() { deliver(.saveProgress(episodeID, seconds: duration, completed: true)) }
    }

    private func reportTime() {
        let seconds = meter.takeUnreported()
        if seconds > 0 { onActivity(.watched(seconds: seconds)) }
    }

    private func send(_ event: WatchMeter.Event, duration: Int) {
        switch event {
        case .countView: deliver(.countView(episodeID))
        case .save(let seconds):
            onWatched(Watched(position: seconds, duration: duration, isCompleted: false))
            if isSignedIn() { deliver(.saveProgress(episodeID, seconds: seconds, completed: false)) }
        }
    }

    /// 앱이 뒤로 간 직후에도 마지막 위치는 보내고 멈춘다. 기록 실패가 감상을 방해하면 안 되므로 알리지 않는다.
    private func deliver(_ endpoint: Endpoint<NoContent>) {
        let background = BackgroundTime()
        Task {
            _ = try? await api.send(endpoint)
            background.end()
        }
    }
}
