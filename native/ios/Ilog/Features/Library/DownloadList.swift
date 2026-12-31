import SwiftUI

/// 받아 둔 회차. 구독이 끝나면 목록은 남지만 재생은 다시 구독할 때까지 멈춘다.
struct DownloadList: View {
    @Environment(DownloadStore.self) private var downloads
    @Environment(RewardsStore.self) private var rewards
    @Environment(Router.self) private var router

    var body: some View {
        if downloads.mine.isEmpty {
            PromptView(symbol: "arrow.down.circle.fill", title: "받아 둔 작품이 없어요", message: rewards.isVip ? "작품 화면의 다운로드를 누르면 인터넷 없이도 볼 수 있어요." : "VIP는 작품을 받아 두고 인터넷 없이도 볼 수 있어요.",
                       action: rewards.isVip ? nil : ("VIP 알아보기", { router.sheet = .membership }))
        } else {
            LazyVStack(spacing: 4) { ForEach(downloads.mine) { row($0) } }.padding(.horizontal, 16)
        }
    }

    private func row(_ item: DownloadedEpisode) -> some View {
        HStack(spacing: 14) {
            Button { open(item) } label: {
                HStack(spacing: 14) {
                    Thumbnail(url: item.thumbUrl, duration: item.playback.durationSec).frame(width: 132)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(item.title).font(.headline).foregroundStyle(Theme.text).lineLimit(2).multilineTextAlignment(.leading)
                        Text(status(item)).font(.footnote).foregroundStyle(Theme.muted)
                    }
                    Spacer(minLength: 0)
                }
            }
            .buttonStyle(.card)
            AsyncButton { await downloads.remove(item.id) } label: { Image(systemName: "trash").foregroundStyle(Theme.muted).frame(width: 44, height: 44) }.accessibilityLabel("\(item.title) 지우기")
        }
        .padding(.vertical, 8)
    }

    private func status(_ item: DownloadedEpisode) -> String {
        if case .downloading(let progress) = downloads.state(of: item.id) { return "받는 중 \(Int(progress * 100))%" }
        return rewards.canPlayDownloads ? item.creator?.displayName ?? "받음" : "VIP가 되면 다시 볼 수 있어요"
    }

    private func open(_ item: DownloadedEpisode) {
        guard item.isComplete else { return }
        guard rewards.canPlayDownloads else { router.sheet = .membership; return }
        router.open(.watch(EpisodeRef(id: item.id, title: item.title, thumbUrl: item.thumbUrl, aspectRatio: item.aspectRatio, creator: item.creator)))
    }
}
