import SwiftUI

struct ProfileHeader: View {
    let me: Me
    let onEdit: () -> Void
    @Environment(\.api) private var api
    @Environment(RewardsStore.self) private var rewards
    @State private var followers: Int?

    var body: some View {
        VStack(spacing: 14) {
            Avatar(url: me.avatarUrl, name: me.displayName, size: 104).overlay { Circle().stroke(.white.opacity(0.2), lineWidth: 1) }
            VStack(spacing: 5) {
                HStack(spacing: 8) {
                    Text(me.displayName).font(.title.bold()).foregroundStyle(Theme.text)
                    if rewards.isVip { VipBadge() }
                }
                Text("@\(me.handle)").font(.subheadline).foregroundStyle(Theme.secondary)
            }
            if let bio = me.bio, !bio.isEmpty { Text(bio).font(.subheadline).foregroundStyle(Theme.text).multilineTextAlignment(.center).padding(.horizontal, 32) }
            HStack(spacing: 0) {
                fact(followers.map(Format.count) ?? "-", "팔로워")
                Divider().frame(height: 30)
                fact(me.role.label, "역할")
                Divider().frame(height: 30)
                fact(me.createdAt.formatted(.dateTime.year(.twoDigits).month(.twoDigits).locale(.korean)), "가입")
            }
            .padding(.vertical, 6)
            Button("프로필 수정", action: onEdit).buttonStyle(.quiet)
        }
        .padding(.horizontal, Theme.gutter)
        .task(id: me.handle) {
            guard let page = try? await api.send(.search(me.handle, kind: .user, cursor: nil)) else { return }
            for case .user(let user, let count) in page.items where user.handle == me.handle { followers = count }
        }
    }

    private func fact(_ value: String, _ label: String) -> some View {
        VStack(spacing: 3) {
            Text(value).font(.headline).foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.7)
            Text(label).font(.caption).foregroundStyle(Theme.muted)
        }
        .frame(maxWidth: .infinity).accessibilityElement(children: .combine)
    }
}

struct GuestHeader: View {
    @Environment(Router.self) private var router

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Spacer(minLength: 110)
            Text("로그인하고\n이어서 보세요").font(.title.bold()).foregroundStyle(.white)
            Text("보던 위치를 기억하고, 좋아요와 댓글을 남기고, 크리에이터와 이야기할 수 있어요.").font(.subheadline).foregroundStyle(.white.opacity(0.85))
            Button { router.sheet = .signIn } label: { Text("로그인 또는 가입").frame(maxWidth: .infinity) }.buttonStyle(.primary).accessibilityIdentifier("profile-signin")
        }
        .padding(22).frame(maxWidth: .infinity, alignment: .leading)
        .background {
            Image("Cinema").resizable().scaledToFill()
                .overlay { LinearGradient(colors: [.black.opacity(0.1), .black.opacity(0.8)], startPoint: .top, endPoint: .bottom) }.accessibilityHidden(true)
        }
        .clipShape(.rect(cornerRadius: 28))
        .padding(.horizontal, 16)
    }
}
