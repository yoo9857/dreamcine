import SwiftUI

/// 얇게 보이지만 잡는 자리는 넉넉한 재생 막대.
struct ReelScrubber: View {
    let player: PlayerModel
    @Binding var isScrubbing: Bool
    @State private var dragged: Double?

    var body: some View {
        GeometryReader { proxy in
            let shown = dragged ?? player.progress
            ZStack(alignment: .leading) {
                Capsule().fill(.white.opacity(0.3))
                Capsule().fill(.white).frame(width: max(4, proxy.size.width * shown))
            }
            .frame(height: dragged == nil ? 3 : 8)
            .frame(maxHeight: .infinity)
            .contentShape(.rect)
            .gesture(DragGesture(minimumDistance: 4)
                .onChanged { isScrubbing = true; dragged = min(1, max(0, $0.location.x / proxy.size.width)) }
                .onEnded { _ in
                    if let dragged { player.seek(to: dragged * player.duration) }
                    dragged = nil
                    isScrubbing = false
                })
        }
        .frame(height: 24)
        .overlay(alignment: .top) {
            if let dragged {
                Text("\(Format.duration(Int(dragged * player.duration))) / \(Format.duration(Int(player.duration)))")
                    .font(.title2.bold()).monospacedDigit().foregroundStyle(.white).shadow(radius: 4).offset(y: -44)
            }
        }
        .animation(.snappy(duration: 0.2), value: dragged == nil)
        .accessibilityElement()
        .accessibilityLabel("재생 위치")
        .accessibilityValue("\(Format.duration(Int(player.position))) / \(Format.duration(Int(player.duration)))")
        .accessibilityAdjustableAction { direction in
            let step = direction == .increment ? 10.0 : -10.0
            player.seek(to: min(player.duration, max(0, player.position + step)))
        }
    }
}
