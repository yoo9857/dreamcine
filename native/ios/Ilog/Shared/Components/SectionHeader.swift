import SwiftUI

struct SectionHeader: View {
    let title: String
    var action: (title: String, run: () -> Void)?

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title).font(.title3.bold()).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
            Spacer()
            if let action {
                Button(action.title, action: action.run).font(.subheadline).foregroundStyle(Theme.muted).frame(minHeight: 32)
            }
        }
        .padding(.horizontal, Theme.gutter)
    }
}

/// 옆으로 넘기는 선반. 한 칸씩 딱 맞게 멈춘다.
struct Shelf<Content: View>: View {
    var spacing: CGFloat = 14
    @ViewBuilder let content: Content

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: spacing) { content }.scrollTargetLayout()
        }
        .contentMargins(.horizontal, Theme.gutter, for: .scrollContent)
        .scrollTargetBehavior(.viewAligned)
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
    }
}
