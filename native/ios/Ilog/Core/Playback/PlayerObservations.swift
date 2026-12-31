import AVFoundation

// 관찰자는 모델과 함께 사라져야 한다. 해제를 화면의 onDisappear 에 맡기면 빠뜨리는 날이 온다.

final class TimeObservation: @unchecked Sendable {
    private let player: AVPlayer
    private let token: Any
    init(player: AVPlayer, token: Any) { self.player = player; self.token = token }
    deinit { player.removeTimeObserver(token) }
}

final class KeyValueObservation: @unchecked Sendable {
    private let observation: NSKeyValueObservation
    init(_ observation: NSKeyValueObservation) { self.observation = observation }
    deinit { observation.invalidate() }
}

final class ItemObservation: @unchecked Sendable {
    private let status: NSKeyValueObservation
    private let tokens: [any NSObjectProtocol]

    @MainActor
    init(item: AVPlayerItem, onFail: @escaping @MainActor @Sendable (String) -> Void, onEnd: @escaping @MainActor @Sendable () -> Void) {
        status = item.observe(\.status) { item, _ in
            guard item.status == .failed else { return }
            let reason = (item.error as NSError?).map { "\($0.domain) \($0.code)" } ?? "알 수 없음"
            Task { @MainActor in onFail(reason) }
        }
        let center = NotificationCenter.default
        tokens = [
            center.addObserver(forName: AVPlayerItem.didPlayToEndTimeNotification, object: item, queue: .main) { _ in
                MainActor.assumeIsolated { onEnd() }
            },
            center.addObserver(forName: AVPlayerItem.failedToPlayToEndTimeNotification, object: item, queue: .main) { _ in
                MainActor.assumeIsolated { onFail("재생 중단") }
            },
        ]
    }

    deinit {
        status.invalidate()
        tokens.forEach(NotificationCenter.default.removeObserver)
    }
}
