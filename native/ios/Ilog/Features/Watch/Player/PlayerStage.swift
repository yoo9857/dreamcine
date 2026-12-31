import SwiftUI

/// 영상 자리에 놓이는 것: 썸네일, 재생 화면, 이어보기 안내, 다음 화 안내.
struct PlayerStage: View {
    let player: PlayerModel
    let thumbUrl: URL?
    let title: String
    let next: Episode?
    let creator: PublicUser?
    @Environment(RewardsStore.self) private var rewards

    var body: some View {
        ZStack {
            Color.black
            if player.phase == .ready {
                PlayerSurface(model: player).accessibilityIdentifier("player")
            } else {
                RemoteImage(url: thumbUrl).overlay(.black.opacity(0.35))
                if player.phase == .loading { ProgressView().controlSize(.large).tint(.white) }
            }
            PlayerGate(player: player, title: title)
            LockPanel(player: player, opensFreely: true)
        }
        .overlay(alignment: .bottom) { PlaybackNotice(player: player, next: next, creator: creator).padding(12) }
        .onChange(of: rewards.isVip) { if !player.isLocked { Task { await player.refreshAccess() } } }
        .task(id: player.resumedFrom) {
            guard player.resumedFrom != nil else { return }
            try? await Task.sleep(for: .seconds(5))
            if !Task.isCancelled { player.dismissResumeNotice() }
        }
    }
}
