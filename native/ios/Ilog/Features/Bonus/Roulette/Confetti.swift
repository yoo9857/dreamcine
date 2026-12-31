import SwiftUI

/// 당첨 순간의 색종이. 한 장의 그림에 직접 그려 가볍고, 다 떨어지면 시계도 멈춘다.
struct Confetti: View {
    let trigger: Int
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var startedAt: Date?

    private struct Piece { let x, delay, speed, drift, spin, size: Double; let color: Color }
    private static let length = 2.4
    private static let pieces: [Piece] = {
        var random = SystemRandomNumberGenerator()
        let colors = [Theme.vip, Theme.brandBright, .white, Color(hex: 0xFBE6B4), Theme.brand]
        return (0..<70).map { index in
            Piece(x: .random(in: 0...1, using: &random), delay: .random(in: 0...0.35, using: &random), speed: .random(in: 0.55...1, using: &random), drift: .random(in: -0.12...0.12, using: &random),
                  spin: .random(in: 2...9, using: &random), size: .random(in: 5...10, using: &random), color: colors[index % colors.count])
        }
    }()

    var body: some View {
        TimelineView(.animation(paused: startedAt == nil)) { timeline in
            Canvas { context, size in
                guard let startedAt else { return }
                let now = timeline.date.timeIntervalSince(startedAt)
                for piece in Self.pieces {
                    let time = (now - piece.delay) / (Self.length - 0.35)
                    guard time > 0, time < 1 else { continue }
                    let y = (time * time * 0.75 + time * 0.45) * piece.speed * size.height
                    var layer = context
                    layer.translateBy(x: (piece.x + piece.drift * time) * size.width, y: y - 20)
                    layer.rotate(by: .radians(piece.spin * time))
                    layer.scaleBy(x: cos(piece.spin * time * 1.7), y: 1)
                    layer.opacity = min(1, (1 - time) * 3)
                    layer.fill(Path(CGRect(x: -piece.size / 2, y: -piece.size * 0.3, width: piece.size, height: piece.size * 0.6)), with: .color(piece.color))
                }
            }
        }
        .allowsHitTesting(false).accessibilityHidden(true)
        .task(id: trigger) {
            guard trigger > 0, !reduceMotion else { return }
            startedAt = .now
            try? await Task.sleep(for: .seconds(Self.length))
            startedAt = nil
        }
    }
}
