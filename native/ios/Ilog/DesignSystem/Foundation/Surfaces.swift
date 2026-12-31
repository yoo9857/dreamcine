import SwiftUI

extension View {
    /// 영상 위에 뜨는 조작부의 바탕. 새 iOS 에서는 시스템의 유리 재질을 그대로 쓴다.
    @ViewBuilder func floatingSurface(in shape: some Shape) -> some View {
        if #available(iOS 26, *) {
            glassEffect(.regular.interactive(), in: shape)
        } else {
            background(.ultraThinMaterial, in: shape)
        }
    }
}

extension View {
    /// 그림이 화면 맨 위까지 차는 화면에서 상단 막대 뒤의 경계선을 없앤다.
    @ViewBuilder func seamlessTopEdge(isHidden: Bool = false) -> some View {
        if #available(iOS 26, *) {
            scrollEdgeEffectStyle(.soft, for: .top).scrollEdgeEffectHidden(isHidden, for: .top)
        } else {
            toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        }
    }

    /// 글이 많은 화면에서 상단 막대로 스며들 듯 사라지게 한다.
    @ViewBuilder func softTopEdge() -> some View {
        if #available(iOS 26, *) { scrollEdgeEffectStyle(.soft, for: .top) } else { self }
    }

    /// 화면 아래에 붙는 입력창의 바탕.
    func bottomBar() -> some View {
        background { Theme.background.opacity(0.96).overlay(alignment: .top) { Color.white.opacity(0.08).frame(height: 1) }.ignoresSafeArea() }
    }
}

/// 화면 전체의 바탕. 상단 막대 뒤까지 찬다.
struct AmbientBackground: View {
    let url: URL?
    var body: some View { AmbientGradient(url: url).ignoresSafeArea() }
}

/// 그림의 색이 위쪽에 은은하게 번지는 면.
struct AmbientGradient: View {
    let url: URL?
    @State private var color: AmbientColor?

    var body: some View {
        LinearGradient(colors: [color.map(Color.init) ?? Theme.background, Theme.background], startPoint: .top, endPoint: .init(x: 0.5, y: 0.7))
            .background(Theme.background)
            .animation(.easeOut(duration: 0.6), value: color)
            .task(id: url) { if let url { color = await ImagePipeline.shared.ambient(url) } }
    }
}
