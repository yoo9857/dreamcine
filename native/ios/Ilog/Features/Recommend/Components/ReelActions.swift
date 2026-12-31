import SwiftUI

struct ReelActions: View {
    let item: FeedItem
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router
    @State private var confirmsBlock = false

    var body: some View {
        let like = engagement.like(for: item.id, isOn: item.isLiked, count: item.likeCount)
        VStack(spacing: 18) {
            Button {
                Task { await MemberGate(session: session, router: router) { try await engagement.toggleLike(item.id, current: like) } }
            } label: {
                icon(like.isOn ? "heart.fill" : "heart", like.count > 0 ? Format.count(like.count) : "좋아요", tint: like.isOn ? Theme.brandBright : .white)
            }
            .sensoryFeedback(.success, trigger: like.isOn) { _, now in now }
            .accessibilityLabel(like.isOn ? "좋아요 취소" : "좋아요")

            Button { router.sheet = .comments(episodeID: item.id) } label: { icon("bubble.right", "댓글") }
            if let link = Links.watch(item.id) { ShareLink(item: link) { icon("arrowshape.turn.up.right", "공유") } }
            Menu {
                Button("작품 정보", systemImage: "info.circle") { router.open(.watch(EpisodeRef(item))) }
                Button("신고", systemImage: "flag") { router.sheet = session.me == nil ? .signIn : .report(.episode(id: item.id)) }
                if item.creator.handle != session.me?.handle {
                    Button("\(item.creator.displayName) 차단", systemImage: "hand.raised", role: .destructive) { confirmsBlock = true }
                }
            } label: {
                icon("ellipsis", "더보기")
            }
        }
        .buttonStyle(.card)
        .blockConfirmation(item.creator, isPresented: $confirmsBlock)
    }

    private func icon(_ symbol: String, _ label: String, tint: Color = .white) -> some View {
        VStack(spacing: 5) {
            Image(systemName: symbol).font(.system(size: 26, weight: .semibold)).foregroundStyle(tint).frame(height: 30).contentTransition(.symbolEffect(.replace))
            Text(label).font(.caption2.weight(.semibold)).foregroundStyle(.white).monospacedDigit()
        }
        .frame(minWidth: 48, minHeight: 48).shadow(color: .black.opacity(0.5), radius: 4)
    }
}
