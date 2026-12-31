import SwiftUI

/// 회차를 기기에 받아 두는 버튼. VIP 가 아니면 구독 화면을 연다.
struct DownloadTile<Label: View>: View {
    let episode: Episode
    let creator: PublicUser?
    let player: PlayerModel
    /// 그림, 글, 켜짐 여부로 다른 버튼과 같은 모양을 그린다.
    let label: (String, String, Bool) -> Label

    @Environment(RewardsStore.self) private var rewards
    @Environment(DownloadStore.self) private var downloads
    @Environment(Router.self) private var router
    @State private var confirmsRemoval = false

    var body: some View {
        Button(action: tap) {
            switch downloads.state(of: episode.id) {
            case .none: label("arrow.down.circle", "다운로드", false)
            case .downloading(let progress): label("arrow.down.circle.dotted", "\(Int(progress * 100))%", true)
            case .ready: label("checkmark.circle.fill", "받음", true)
            }
        }
        .accessibilityIdentifier("download")
        .confirmationDialog("받아 둔 영상을 지울까요?", isPresented: $confirmsRemoval, titleVisibility: .visible) {
            Button("지우기", role: .destructive) { Task { await downloads.remove(episode.id) } }
        }
    }

    private func tap() {
        guard downloads.state(of: episode.id) == .none else { confirmsRemoval = true; return }
        guard let playback = player.playback else { return }
        guard rewards.isVip else { router.sheet = .membership; return }
        // 내가 올린 작품처럼 구독과 관계없이 받을 수 없는 회차가 있다.
        guard playback.access?.canDownload == true else { router.say("이 작품은 다운로드할 수 없어요."); return }
        downloads.start(DownloadRequest(id: episode.id, title: episode.title, thumbUrl: episode.thumbUrl, aspectRatio: playback.aspectRatio, creator: creator), playback: playback)
    }
}
