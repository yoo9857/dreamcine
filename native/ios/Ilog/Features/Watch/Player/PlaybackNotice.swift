import SwiftUI

/// 이어보기와 다음 화 안내. 재생 위치를 읽는 곳을 여기로 좁혀, 1초에 네 번 영상 화면 전체가 다시 그려지지 않게 한다.
struct PlaybackNotice: View {
    let player: PlayerModel
    let next: Episode?
    let creator: PublicUser?

    var body: some View {
        Group { notice }
            .animation(.snappy, value: player.resumedFrom)
            .animation(.snappy, value: showsNext)
    }

    /// 끝나기 10초 전부터 다음 화를 권한다. (08_UIUX_SPEC §5)
    private var showsNext: Bool { next != nil && player.phase == .ready && (player.hasEnded || (player.duration > 20 && player.remaining < 10)) }

    @ViewBuilder private var notice: some View {
        if showsNext, let next {
            NavigationLink(value: Route.watch(EpisodeRef(id: next.id, title: next.title, thumbUrl: next.thumbUrl, creator: creator))) {
                Label("다음 화: \(next.title)", systemImage: "forward.end.fill").lineLimit(1)
            }
            .buttonStyle(.primary)
            .transition(.move(edge: .bottom).combined(with: .opacity))
        } else if let seconds = player.resumedFrom {
            HStack(spacing: 12) {
                Text("\(Format.duration(seconds))부터 이어서 재생해요").font(.subheadline).foregroundStyle(.white)
                Button("처음부터") { player.startOver() }.font(.subheadline.bold()).foregroundStyle(Theme.brandBright).frame(minHeight: 44)
            }
            .padding(.horizontal, 18)
            .background(.black.opacity(0.8), in: .capsule)
            .transition(.move(edge: .bottom).combined(with: .opacity))
        }
    }
}
