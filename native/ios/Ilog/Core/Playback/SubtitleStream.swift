import Foundation
import Observation

/// 고른 자막을 받아 지금 보여 줄 문장을 고른다.
@MainActor @Observable
final class SubtitleStream {
    private(set) var track: SubtitleTrack?
    private(set) var text: String?
    private var cues: WebVTT?
    private var loading: Task<Void, Never>?

    func select(_ next: SubtitleTrack?) {
        loading?.cancel()
        (track, cues, text) = (next, nil, nil)
        guard let next else { return }
        loading = Task { [weak self] in
            let parsed = await WebVTT.load(next.url)
            guard !Task.isCancelled else { return }
            if let parsed { self?.cues = parsed } else { self?.track = nil }
        }
    }

    func tick(_ now: Double) {
        let next = cues?.text(at: now)
        if next != text { text = next }
    }

    /// 전체 화면에는 우리 화면을 겹칠 수 없어, 안내를 자막 자리에 띄운다.
    func say(_ message: String?) { text = message }
}
