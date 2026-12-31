import SwiftUI

/// 탭 화면의 위쪽에는 제목만 둔다. 예외는 프로필 하나로, 오른쪽에 알림과 설정이 있다.
extension View {
    func mainTopBar(_ title: String) -> some View {
        mainTopBar(.topBarLeading) { Text(title).font(.title2.bold()).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader) }
    }

    /// 로고 그림의 양옆은 빛 번짐이라, 글자가 여백선에 맞도록 잘라 쓴다.
    func mainTopBarWithLogo() -> some View {
        mainTopBar(.topBarLeading) { Image("Logo").resizable().scaledToFill().frame(width: 92, height: 40).clipped().accessibilityLabel("ilog") }
    }

    /// 가운데에 두는 제목(`.principal`)은 시스템 제목 자리를 쓰므로, 제목을 없애면 함께 사라진다.
    @ViewBuilder func mainTopBar(_ placement: ToolbarItemPlacement, @ViewBuilder content: () -> some View) -> some View {
        let content = content().fixedSize()
        softTopEdge().navigationTitle("").toolbarTitleDisplayMode(.inline).toolbar {
            if #available(iOS 26, *) {
                ToolbarItem(placement: placement) { content }.sharedBackgroundVisibility(.hidden)
            } else {
                ToolbarItem(placement: placement) { content }
            }
        }
    }
}
