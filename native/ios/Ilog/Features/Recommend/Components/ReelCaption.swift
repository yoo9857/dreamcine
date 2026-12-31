import SwiftUI

struct ReelCaption: View {
    let entry: Recommendation
    /// 가로 작품은 제목이 영상 위에 따로 있다.
    let showsTitle: Bool
    @Environment(Router.self) private var router

    var body: some View {
        let item = entry.item
        VStack(alignment: .leading, spacing: 10) {
            if showsTitle { ReasonChip(text: entry.reasonText) }
            HStack(spacing: 10) {
                Button { router.open(.creator(item.creator)) } label: {
                    HStack(spacing: 10) { Avatar(url: item.creator.avatarUrl, name: item.creator.displayName, size: 38); UserName(user: item.creator) }
                }
                .buttonStyle(.card)
                ReelFollowButton(handle: item.creator.handle)
            }
            if showsTitle {
                Button { router.open(.watch(EpisodeRef(item))) } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(item.title).font(.title3.bold()).foregroundStyle(.white).lineLimit(2).multilineTextAlignment(.leading)
                        Text(meta(item)).font(.footnote).foregroundStyle(.white.opacity(0.8))
                    }
                }
                .buttonStyle(.card)
                .accessibilityHint("작품 정보를 봐요")
            }
        }
        .shadow(color: .black.opacity(0.45), radius: 4)
    }

    private func meta(_ item: FeedItem) -> String {
        var parts = [item.workType.label, Format.relative(item.publishedAt)]
        if let badge = item.ageRating.badge { parts.append("\(badge)세 이상") }
        return parts.joined(separator: " · ")
    }
}

/// 영상 위에서는 채운 버튼이 장면을 가리므로 테두리만 둔다. 이미 팔로우했다면 자리를 비운다.
private struct ReelFollowButton: View {
    let handle: String
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router

    var body: some View {
        if session.me?.handle != handle, !engagement.isFollowing(handle) {
            Button("팔로우") {
                Task { await MemberGate(session: session, router: router) { try await engagement.toggleFollow(handle) } }
            }
            .font(.footnote.weight(.bold)).foregroundStyle(.white)
            .padding(.horizontal, 12).frame(minHeight: 30).overlay { Capsule().stroke(.white.opacity(0.8), lineWidth: 1) }
            .frame(minHeight: 44).contentShape(.rect).buttonStyle(.card)
        }
    }
}
