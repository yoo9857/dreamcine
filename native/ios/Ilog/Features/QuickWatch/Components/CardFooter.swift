import SwiftUI

/// 카드 아래의 크리에이터와 바로 할 수 있는 일.
struct CardFooter: View {
    let item: FeedItem
    var isTile = false
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router

    var body: some View {
        let like = engagement.like(for: item.id, isOn: item.isLiked, count: item.likeCount)
        HStack(spacing: 4) {
            NavigationLink(value: Route.creator(item.creator)) {
                HStack(spacing: isTile ? 8 : 11) {
                    Avatar(url: item.creator.avatarUrl, name: item.creator.displayName, size: isTile ? 26 : 36)
                    VStack(alignment: .leading, spacing: 1) {
                        UserName(user: item.creator, font: (isTile ? Font.caption : .subheadline).weight(.semibold))
                        if !isTile { Text(Format.relative(item.publishedAt)).font(.caption).foregroundStyle(Theme.muted) }
                    }
                }
            }
            .buttonStyle(.card)
            Spacer(minLength: isTile ? 2 : 8)
            Button {
                Task { await MemberGate(session: session, router: router) { try await engagement.toggleLike(item.id, current: like) } }
            } label: {
                HStack(spacing: isTile ? 3 : 5) {
                    Image(systemName: like.isOn ? "heart.fill" : "heart").font(isTile ? .body : .title3).foregroundStyle(like.isOn ? Theme.brandBright : Theme.text).contentTransition(.symbolEffect(.replace))
                    if like.count > 0 || !isTile { Text(like.count > 0 ? Format.count(like.count) : "좋아요").font((isTile ? Font.caption : .subheadline).weight(.semibold)).monospacedDigit().foregroundStyle(Theme.secondary)
                        .contentTransition(.numericText()).animation(.snappy, value: like.count) }
                }
                .frame(minWidth: isTile ? 34 : 44, minHeight: 44)
            }
            .sensoryFeedback(.success, trigger: like.isOn) { _, now in now }
            .accessibilityLabel(like.isOn ? "좋아요 취소" : "좋아요").accessibilityValue("\(like.count)개")
            if !isTile, let link = Links.watch(item.id) {
                ShareLink(item: link, subject: Text(item.title)) { Image(systemName: "arrowshape.turn.up.right").font(.title3).foregroundStyle(Theme.text).frame(width: 44, height: 44) }
                    .accessibilityLabel("공유")
            }
        }
        .buttonStyle(.card)
        .padding(.horizontal, 6)
    }
}
