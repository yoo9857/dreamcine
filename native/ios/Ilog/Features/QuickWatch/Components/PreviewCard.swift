import SwiftUI

/// 영상 위에 제목을 얹은 카드. 보고 있는 줄만 밝고 움직인다.
struct PreviewCard: View {
    /// 한 줄에 몇 개가 놓이는지에 따라 달라지는 모양.
    struct Layout {
        let ratio: CGFloat
        let isTile: Bool

        init(row: QuickRow, isWide: Bool) {
            isTile = row.items.count > 1
            // 같은 줄의 카드는 높이가 같아야 한다.
            switch (isTile, row.isPortrait) {
            case (true, true): ratio = 9.0 / 16
            case (false, true): ratio = 4.0 / 5
            case (true, false): ratio = isWide ? 16.0 / 9 : 4.0 / 5
            case (false, false): ratio = 16.0 / 9
            }
        }
    }

    let item: FeedItem
    let layout: Layout
    let preview: PlayerModel?
    let onOpen: () -> Void
    @Environment(Router.self) private var router

    var body: some View {
        let ref = EpisodeRef(item, from: "quick")
        VStack(spacing: 8) {
            Button {
                onOpen()
                router.open(.watch(ref))
            } label: {
                media.zoomSource(ref.origin)
            }
            .buttonStyle(.card)
            .accessibilityLabel("\(item.title) 재생, \(meta)").accessibilityIdentifier("quick-\(item.id)")
            .overlay(alignment: .topTrailing) { if let preview, preview.phase == .ready { MuteButton(player: preview).padding(layout.isTile ? 2 : 8) } }
            CardFooter(item: item, isTile: layout.isTile)
        }
    }

    private var media: some View {
        RemoteImage(url: item.thumbUrl)
            .aspectRatio(layout.ratio, contentMode: .fit)
            .overlay { if let preview { PreviewSurface(player: preview) } }
            .overlay { LinearGradient(stops: [.init(color: .clear, location: 0.45), .init(color: .black.opacity(0.82), location: 1)], startPoint: .top, endPoint: .bottom) }
            .overlay(alignment: .topLeading) { badge.padding(layout.isTile ? 10 : 14) }
            .overlay(alignment: .bottomLeading) { caption.padding(.horizontal, layout.isTile ? 13 : 18).padding(.bottom, layout.isTile ? 14 : 18) }
            .overlay(alignment: .bottom) { if let preview { PreviewProgress(player: preview) } }
            .clipShape(.rect(cornerRadius: layout.isTile ? 18 : Theme.Radius.large))
            .overlay { RoundedRectangle(cornerRadius: layout.isTile ? 18 : Theme.Radius.large).strokeBorder(.white.opacity(0.1)) }
    }

    private var badge: some View {
        VStack(alignment: .leading, spacing: 6) {
            PopularBadge(id: item.id, isCompact: layout.isTile)
            if item.isNew {
                Text("새 작품").font(.caption2.weight(.bold)).foregroundStyle(.white).padding(.horizontal, 9).padding(.vertical, 4).background(.black.opacity(0.55), in: .capsule)
            }
        }
    }

    private var caption: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(item.title).font((layout.isTile ? Font.headline : .title2).weight(.heavy)).tracking(-0.2).foregroundStyle(.white).lineLimit(2).multilineTextAlignment(.leading)
            HStack(spacing: 8) {
                Text(meta).foregroundStyle(.white.opacity(0.85)).lineLimit(1)
                if let age = item.ageRating.badge {
                    Text(age).font(.caption2.weight(.bold)).foregroundStyle(.white).padding(.horizontal, 5).padding(.vertical, 2).overlay { RoundedRectangle(cornerRadius: 4).stroke(.white.opacity(0.7)) }
                }
            }
            .font((layout.isTile ? Font.caption : .subheadline).weight(.medium))
        }
    }

    private var meta: String { ([item.workType.label] + (item.durationSec.map { [Format.duration($0)] } ?? [])).joined(separator: " · ") }
}

private extension FeedItem {
    var isNew: Bool { Date.now.timeIntervalSince(publishedAt) < 14 * 86_400 }
}

/// 첫 장면이 준비된 뒤에 나타나므로 썸네일에서 영상으로 자연스럽게 바뀐다.
private struct PreviewSurface: View {
    let player: PlayerModel

    var body: some View {
        let isMoving = player.isPlaying && !player.isBuffering && player.position > 0
        PlayerLayerView(player: player.player, fills: true)
            .opacity(isMoving ? 1 : 0).animation(.easeOut(duration: 0.35), value: isMoving)
            .allowsHitTesting(false).accessibilityHidden(true)
    }
}

private struct PreviewProgress: View {
    let player: PlayerModel

    var body: some View {
        GeometryReader { proxy in
            Theme.brandBright.frame(width: proxy.size.width * player.progress).animation(.linear(duration: 0.25), value: player.progress)
        }
        .frame(height: 3).background(.white.opacity(0.25)).accessibilityHidden(true)
    }
}

private struct MuteButton: View {
    let player: PlayerModel

    var body: some View {
        Button {
            player.isMuted.toggle()
            if !player.isMuted { AudioSession.activate() }
        } label: {
            Image(systemName: player.isMuted ? "speaker.slash.fill" : "speaker.wave.2.fill").font(.subheadline).foregroundStyle(.white)
                .frame(width: 36, height: 36).background(.black.opacity(0.5), in: .circle).contentTransition(.symbolEffect(.replace))
                .frame(width: 44, height: 44).contentShape(.circle)
        }
        .accessibilityLabel(player.isMuted ? "소리 켜기" : "소리 끄기")
    }
}
