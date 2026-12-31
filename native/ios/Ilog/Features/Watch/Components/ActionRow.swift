import SwiftUI

struct ActionRow: View {
    let episode: Episode
    let series: Series?
    let creator: PublicUser?
    let player: PlayerModel

    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router
    @Environment(\.dismiss) private var dismiss
    @State private var confirmsBlock = false

    var body: some View {
        let like = engagement.like(for: episode.id, count: episode.likeCount)
        HStack(spacing: 10) {
            Button {
                Task { await MemberGate(session: session, router: router) { try await engagement.toggleLike(episode.id, current: like) } }
            } label: {
                tile(like.isOn ? "heart.fill" : "heart", like.count > 0 ? Format.count(like.count) : "좋아요", tint: like.isOn ? Theme.brandBright : Theme.text)
            }
            .sensoryFeedback(.success, trigger: like.isOn) { _, now in now }
            .accessibilityLabel(like.isOn ? "좋아요 취소" : "좋아요")
            .accessibilityValue("\(like.count)개")

            if let link = Links.watch(episode.id) {
                ShareLink(item: link, subject: Text(episode.title)) { tile("arrowshape.turn.up.right", "공유") }
            }
            if player.playback?.access != nil { DownloadTile(episode: episode, creator: creator, player: player) { tile($0, $1, tint: $2 ? Theme.vip : Theme.text) } }
            PlaybackMenu(player: player) { tile("slider.horizontal.3", "재생 설정") }
            Menu { more } label: { tile("ellipsis", "더보기") }.accessibilityIdentifier("more")
        }
        .buttonStyle(.card)
        .padding(.horizontal, Theme.gutter)
        .blockConfirmation(creator, isPresented: $confirmsBlock) { dismiss() }
    }

    private func tile(_ symbol: String, _ label: String, tint: Color = Theme.text) -> some View {
        VStack(spacing: 7) {
            Image(systemName: symbol).font(.title3.weight(.semibold)).foregroundStyle(tint).frame(height: 24).contentTransition(.symbolEffect(.replace))
            Text(label).font(.caption.weight(.medium)).foregroundStyle(Theme.secondary).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, minHeight: 68)
        .background(.white.opacity(0.08), in: .rect(cornerRadius: Theme.Radius.medium))
    }

    @ViewBuilder private var more: some View {
        Button("작품 신고", systemImage: "flag") { report(.episode(id: episode.id)) }
        if let series { Button("크리에이터 신고", systemImage: "person.crop.circle.badge.exclamationmark") { report(.user(id: series.ownerId)) } }
        if let creator, creator.handle != session.me?.handle {
            Button("\(creator.displayName) 차단", systemImage: "hand.raised", role: .destructive) { confirmsBlock = true }
        }
    }

    private func report(_ target: ReportTarget) { router.sheet = session.me == nil ? .signIn : .report(target) }
}
