import SwiftUI

/// 화면 맨 위에 늘 붙어 있는 검색창과 형식 탭. 아무리 내려가도 바로 찾고 바로 옮겨 갈 수 있다.
struct QuickWatchHeader: View {
    let categories: [QuickCategory]
    @Binding var selection: QuickCategory?

    var body: some View {
        VStack(spacing: 0) {
            SearchPill().padding(.top, 4)
            CategoryTabs(categories: categories, selection: $selection)
        }
        .background(alignment: .bottom) { Color.white.opacity(0.1).frame(height: 1) }
        .background { Theme.background.opacity(0.96).ignoresSafeArea(edges: .top) }
    }
}

private struct SearchPill: View {
    @Environment(Router.self) private var router

    var body: some View {
        Button { router.open(.search) } label: {
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass").foregroundStyle(Theme.text)
                Text("작품, 시리즈, 크리에이터 검색").foregroundStyle(Theme.muted)
                Spacer(minLength: 0)
            }
            .font(.subheadline).padding(.horizontal, 18).frame(minHeight: 46).background(.white.opacity(0.08), in: .capsule)
        }
        .buttonStyle(.card).padding(.horizontal, 12).accessibilityIdentifier("open-search")
    }
}
