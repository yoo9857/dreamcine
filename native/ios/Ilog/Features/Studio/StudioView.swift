import SwiftUI

/// 제작 도구는 웹 스튜디오를 로그인된 채로 보여 준다.
struct StudioView: View {
    @Environment(\.api) private var api
    @Environment(SessionStore.self) private var session
    @Environment(Router.self) private var router
    @State private var isUploading = false

    var body: some View {
        Group {
            if let me = session.me {
                if let cookie = api.sessionCookie, me.role.canCreate || isUploading {
                    MemberPageView(address: api.origin.appending(path: isUploading ? "upload" : "studio"), cookie: cookie)
                } else {
                    welcome
                }
            } else {
                ScrollView {
                    PromptView(symbol: "video.badge.plus", title: "내 작품을 세상에 공개하세요", message: "로그인하면 스튜디오에서 영상을 올리고 시리즈와 자막을 관리할 수 있어요.",
                               action: ("로그인", { router.sheet = .signIn })).padding(.top, 80)
                }
            }
        }
        .navigationTitle("스튜디오").toolbarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        // 올리는 동안 역할이 바뀌었을 수 있다.
        .onDisappear { if isUploading { Task { await session.refresh() } } }
    }

    /// 심사는 없다. 이메일을 확인한 회원은 첫 영상을 올리는 순간 서버가 크리에이터로 바꾼다. (`startCreating`)
    private var welcome: some View {
        ScrollView {
            VStack(spacing: 0) {
                Color.clear.frame(height: 260).overlay { Image("Cinema").resizable().scaledToFill() }.clipped()
                    .overlay { LinearGradient(colors: [.clear, Theme.background], startPoint: .center, endPoint: .bottom) }.accessibilityHidden(true)
                PromptView(symbol: "sparkles.tv.fill", title: "첫 작품을 올려 보세요", message: "첫 영상을 올리면 바로 크리에이터가 돼요. 따로 심사를 기다리지 않아도 돼요.",
                           action: ("영상 올리기", { isUploading = true }))
                Link("크리에이터 지원서 쓰기", destination: Links.creatorApply).buttonStyle(.quiet)
            }
        }
    }
}
