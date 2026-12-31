import SwiftUI

struct ProfileView: View {
    @Environment(SessionStore.self) private var session
    @Environment(WatchHistory.self) private var history
    @Environment(Router.self) private var router
    @Environment(InboxStore.self) private var inbox
    @State private var isEditing = false
    @State private var confirmsSignOut = false

    @ViewBuilder private var actions: some View {
        Button { router.open(.inbox) } label: {
            Image(systemName: inbox.total > 0 ? "bell.badge.fill" : "bell").symbolRenderingMode(inbox.total > 0 ? .multicolor : .monochrome)
        }
        .accessibilityLabel("알림").accessibilityValue(inbox.total > 0 ? "새 소식 \(inbox.total)개" : "").accessibilityIdentifier("profile-inbox")
        Button { router.open(.settings) } label: { Image(systemName: "gearshape") }
            .accessibilityLabel("설정").accessibilityIdentifier("profile-settings")
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 30) {
                if let me = session.me { ProfileHeader(me: me) { isEditing = true } } else { GuestHeader() }
                let recent = history.entries.prefix(10)
                if !recent.isEmpty {
                    VStack(spacing: 14) {
                        SectionHeader(title: "최근 본 작품", action: ("모두 보기", { router.open(.library) }))
                        Shelf { ForEach(Array(recent)) { WorkTile(entry: $0, place: "profile").frame(width: 190) } }
                    }
                }
                ProfileMenu(me: session.me)
                if session.me != nil {
                    Button("로그아웃") { confirmsSignOut = true }.font(.subheadline.weight(.semibold)).foregroundStyle(Theme.muted).frame(minHeight: 44)
                }
            }
            .padding(.vertical, 20).frame(maxWidth: 680).frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .background { AmbientBackground(url: session.me?.avatarUrl) }
        .mainTopBar("프로필")
        .toolbar { ToolbarItemGroup(placement: .topBarTrailing) { actions } }
        .refreshable { await session.refresh() }
        .sheet(isPresented: $isEditing) { if let me = session.me { EditProfileView(me: me) } }
        .confirmationDialog("로그아웃할까요?", isPresented: $confirmsSignOut, titleVisibility: .visible) {
            Button("로그아웃", role: .destructive) { Task { await session.signOut() } }
        }
    }
}
