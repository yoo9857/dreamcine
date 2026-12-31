import SwiftUI

/// 내용이 올 자리를 같은 모양으로 먼저 보여 준다. 다 받으면 화면이 밀리지 않고 그대로 채워진다.
struct SkeletonBlock: View {
    var radius: CGFloat = Theme.Radius.small
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isBright = false

    var body: some View {
        RoundedRectangle(cornerRadius: radius)
            .fill(Theme.overlay)
            .opacity(isBright ? 1 : 0.5)
            .animation(reduceMotion ? nil : .easeInOut(duration: 0.9).repeatForever(), value: isBright)
            .onAppear { isBright = true }
            .accessibilityHidden(true)
    }
}

struct RowSkeleton: View {
    var leading: CGSize = .init(width: 48, height: 48)
    var radius: CGFloat = 24
    var count = 5

    var body: some View {
        VStack(spacing: 22) {
            ForEach(0..<count, id: \.self) { _ in
                HStack(spacing: 14) {
                    SkeletonBlock(radius: radius).frame(width: leading.width, height: leading.height)
                    VStack(alignment: .leading, spacing: 8) {
                        SkeletonBlock().frame(height: 14).frame(maxWidth: 200)
                        SkeletonBlock().frame(height: 12).frame(maxWidth: 120)
                    }
                    Spacer(minLength: 0)
                }
            }
        }
        .accessibilityElement(children: .ignore).accessibilityLabel("불러오는 중")
    }
}
