import SwiftUI

/// 첫 실행이면 안내부터, 아니면 바로 본 화면.
struct RootView: View {
    let container: AppContainer
    @Environment(Preferences.self) private var preferences

    var body: some View {
        ZStack {
            // 연령을 고르기 전에는 작품을 하나도 받지 않는다.
            if preferences.isOnboarded { MainTabs(container: container).transition(.opacity) } else { OnboardingView().transition(.opacity) }
        }
        .animation(.easeInOut(duration: 0.35), value: preferences.isOnboarded)
    }
}
