import SwiftUI

/// 고른 관람 연령보다 높은 등급의 작품을 가린다.
struct AudienceBarrier: View {
    @Environment(Router.self) private var router

    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: "lock.fill").font(.title).foregroundStyle(Theme.secondary)
            Text("고른 관람 연령보다 높은 등급의 작품이에요.").font(.subheadline).foregroundStyle(Theme.text).multilineTextAlignment(.center)
            Button("관람 연령 보기") { router.open(.viewingSettings) }.buttonStyle(.quiet)
        }
        .padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(.black)
    }
}
