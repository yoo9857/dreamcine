import SwiftUI

extension EnvironmentValues {
    /// 카드와 시청 화면을 잇는 확대 전환의 공통 이름공간. 탭마다 하나씩 있다.
    @Entry var zoomNamespace: Namespace.ID?
}

extension View {
    func zoomSource(_ origin: String?) -> some View { modifier(ZoomSource(origin: origin)) }
    func zoomDestination(_ origin: String?) -> some View { modifier(ZoomDestination(origin: origin)) }
}

private struct ZoomSource: ViewModifier {
    let origin: String?
    @Environment(\.zoomNamespace) private var namespace

    func body(content: Content) -> some View {
        if let origin, let namespace { content.matchedTransitionSource(id: origin, in: namespace) } else { content }
    }
}

private struct ZoomDestination: ViewModifier {
    let origin: String?
    @Environment(\.zoomNamespace) private var namespace
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        if let origin, let namespace, !reduceMotion { content.navigationTransition(.zoom(sourceID: origin, in: namespace)) } else { content }
    }
}
