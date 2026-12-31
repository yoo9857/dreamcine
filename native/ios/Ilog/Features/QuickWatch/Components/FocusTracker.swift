import CoreGraphics

/// 어느 카드를 보고 있는지 정한다. 기준선은 맨 위에서는 화면 위쪽, 맨 아래에서는 아래쪽에 있어
/// 첫 카드부터 마지막 카드까지 빠짐없이 차례가 온다.
@MainActor
final class FocusTracker {
    private var frames: [String: CGRect] = [:]

    func place(_ id: String, at frame: CGRect) { frames[id] = frame }
    func clear() { frames = [:] }
    func remove(_ id: String) { frames[id] = nil }

    func focused(offset: CGFloat, viewport: CGFloat, content: CGFloat) -> String? {
        let distance = max(content - viewport, 1)
        let progress = min(1, max(0, offset / distance))
        let line = offset + viewport * (0.25 + 0.5 * progress)
        return frames.min { left, right in
            Self.gap(from: line, to: left.value) < Self.gap(from: line, to: right.value)
                || (Self.gap(from: line, to: left.value) == Self.gap(from: line, to: right.value) && (left.value.minY, left.value.minX) < (right.value.minY, right.value.minX))
        }?.key
    }

    private static func gap(from line: CGFloat, to frame: CGRect) -> CGFloat {
        max(0, frame.minY - line, line - frame.maxY)
    }
}
