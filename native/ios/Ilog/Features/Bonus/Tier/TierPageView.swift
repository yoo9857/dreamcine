import SwiftUI

/// 항목별 점수와 다음 등급까지 남은 점수. 점수를 주는 API 가 없어 웹의 내 등급 화면을 로그인된 채로 연다.
struct TierPageView: View {
    @Environment(\.api) private var api

    var body: some View {
        Group {
            if let cookie = api.sessionCookie {
                MemberPageView(address: api.origin.appending(path: "account").appending(path: "tier"), cookie: cookie)
            } else {
                Theme.background
            }
        }
        .navigationTitle("내 등급").toolbarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
    }
}
