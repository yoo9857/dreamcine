import SwiftUI

struct CreatorView: View {
    let user: PublicUser
    @Environment(\.api) private var api
    @Environment(\.dismiss) private var dismiss
    @Environment(EngagementStore.self) private var engagement
    @Environment(SessionStore.self) private var session
    @Environment(Router.self) private var router
    @State private var followers: Int?
    @State private var works: PagedList<FeedItem>?
    @State private var confirmsBlock = false

    private var isMe: Bool { user.handle == session.me?.handle }
    private var isBlocked: Bool { engagement.blocked.contains(user.handle) }
    /// 채널로 들어온 길에 따라 등급이 빠져 있을 수 있어, 작품에 실린 최신 정보를 우선한다.
    private var shown: PublicUser { works?.items.first?.creator ?? user }

    var body: some View {
        ScrollView {
            VStack(spacing: 30) {
                header
                if isBlocked {
                    PromptView(symbol: "hand.raised.fill", title: "차단한 크리에이터예요", message: "설정에서 차단을 풀면 다시 볼 수 있어요.")
                } else if let works {
                    VStack(spacing: 18) {
                        SectionHeader(title: "작품")
                        PagedContent(list: works) {
                            FeedGrid(items: works.items.filter(engagement.isVisible), place: "creator") { await works.loadMore(near: $0) }
                        } skeleton: {
                            FeedGridSkeleton()
                        } empty: {
                            PromptView(symbol: "film.fill", title: "공개한 작품이 없어요", message: "팔로우해 두면 첫 작품이 올라올 때 알려 드려요.")
                        }
                    }
                }
            }
            .padding(.vertical, 20)
        }
        .background { AmbientBackground(url: user.avatarUrl) }
        .navigationTitle("").toolbarTitleDisplayMode(.inline)
        .toolbar {
            Menu("더보기", systemImage: "ellipsis") {
                if let link = Links.channel(user.handle) {
                    ShareLink(item: link)
                    Link(destination: link) { Label("웹에서 채널 보기", systemImage: "safari") }
                }
                if !isMe, !isBlocked { Button("차단", systemImage: "hand.raised", role: .destructive) { confirmsBlock = true } }
            }
        }
        .blockConfirmation(user, isPresented: $confirmsBlock) { dismiss() }
        .task { await load() }
    }

    private var header: some View {
        VStack(spacing: 14) {
            Avatar(url: user.avatarUrl, name: user.displayName, size: 112).overlay { Circle().stroke(.white.opacity(0.2), lineWidth: 1) }
            VStack(spacing: 6) {
                UserName(user: shown, font: .title.bold())
                Text(followers.map { "@\(user.handle) · 팔로워 \(Format.count($0))명" } ?? "@\(user.handle)").font(.subheadline).foregroundStyle(Theme.secondary)
            }
            if !isMe, !isBlocked {
                HStack(spacing: 10) {
                    FollowButton(handle: user.handle)
                    Button { if session.me == nil { router.sheet = .signIn } else { router.open(.newMessage(to: user)) } } label: { Label("메시지", systemImage: "paperplane") }
                        .buttonStyle(.quiet)
                }
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func load() async {
        if works == nil {
            let (api, handle) = (api, user.handle)
            works = PagedList(fetch: { try await api.scanLatest(after: $0) { $0.creator.handle == handle } }, onPage: engagement.note)
        }
        async let list: Void? = works?.loadIfNeeded()
        if let page = try? await api.send(.search(user.handle, kind: .user, cursor: nil)) {
            for case .user(let found, let count) in page.items where found.handle == user.handle { followers = count }
        }
        _ = await list
    }
}
