import SwiftUI

/// 영상 가운데에 잠깐씩 뜨는 것: 멈춤, 2배속, 불러오는 중, 재생을 가로막는 안내.
struct ReelStatus: View {
    let player: PlayerModel
    let title: String

    var body: some View {
        ZStack {
            if player.phase == .ready, !player.isPlaying {
                Image(systemName: "play.fill").font(.system(size: 40)).foregroundStyle(.white)
                    .frame(width: 88, height: 88).background(.black.opacity(0.35), in: .circle)
                    .transition(.scale(scale: 1.3).combined(with: .opacity))
            }
            if player.isBuffering || player.phase == .loading { ProgressView().controlSize(.large).tint(.white) }
        }
        .allowsHitTesting(false)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .overlay(alignment: .top) {
            if player.isFast {
                Label("2배속", systemImage: "forward.fill").font(.footnote.weight(.bold)).foregroundStyle(.white)
                    .padding(.horizontal, 14).padding(.vertical, 8).background(.black.opacity(0.5), in: .capsule)
                    .padding(.top, 130).transition(.opacity)
            }
        }
        .overlay { PlayerGate(player: player, title: title) }
        .animation(.easeOut(duration: 0.15), value: player.isPlaying)
        .animation(.easeOut(duration: 0.15), value: player.isFast)
        .sensoryFeedback(.impact, trigger: player.isFast) { _, fast in fast }
    }
}

/// 화면 낭독기가 영상 소리 위로 자막을 읽지 않게 접근성에서는 뺀다.
struct ReelSubtitle: View {
    let player: PlayerModel

    var body: some View {
        if let text = player.subtitles.text {
            Text(text).font(.subheadline.weight(.semibold)).foregroundStyle(.white).multilineTextAlignment(.center)
                .padding(.horizontal, 8).padding(.vertical, 4).background(.black.opacity(0.65), in: .rect(cornerRadius: 6)).padding(10)
                .accessibilityHidden(true)
        }
    }
}
