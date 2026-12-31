import SwiftUI

struct MemberPageView: View {
    let address: URL
    let cookie: HTTPCookie
    @Environment(SessionStore.self) private var session
    @State private var model = MemberPageModel()

    var body: some View {
        ZStack(alignment: .top) {
            MemberPage(address: address, cookie: cookie, model: model).ignoresSafeArea(edges: .bottom).opacity(model.hasContent ? 1 : 0)
            if let failure = model.failure {
                FailureView(error: failure) { model.reload() }.frame(maxHeight: .infinity).background(Theme.background)
            } else if !model.hasContent {
                RowSkeleton(leading: .init(width: 96, height: 64), radius: Theme.Radius.small).padding(Theme.gutter)
            }
            if model.isLoading { ProgressView(value: model.progress).tint(Theme.brandBright) }
        }
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button("이전", systemImage: "chevron.backward.circle") { model.goBack() }.disabled(!model.canGoBack)
                Button("새로고침", systemImage: "arrow.clockwise") { model.reload() }
            }
        }
        // 웹이 로그인이나 첫 화면으로 돌려보냈다면 세션이나 권한이 바뀐 것이다.
        .onChange(of: model.wasTurnedAway) { if model.wasTurnedAway { Task { await session.refresh() } } }
    }
}
