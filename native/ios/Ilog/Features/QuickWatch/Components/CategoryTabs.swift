import SwiftUI

/// 형식 탭. 고른 탭이 늘 보이도록 따라 움직인다.
struct CategoryTabs: View {
    let categories: [QuickCategory]
    @Binding var selection: QuickCategory?
    @Namespace private var underline
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var current: QuickCategory { selection ?? .all }

    var body: some View {
        ScrollViewReader { reader in
            ScrollView(.horizontal) {
                HStack(spacing: 26) {
                    ForEach(categories) { category in tab(category) }
                }
                .padding(.horizontal, Theme.gutter)
            }
            .scrollIndicators(.hidden)
            .onChange(of: selection) { withAnimation(motion) { reader.scrollTo(current, anchor: .center) } }
        }
        .frame(height: 48)
        .animation(motion, value: selection)
    }

    private var motion: Animation? { reduceMotion ? nil : .snappy(duration: 0.28) }

    private func tab(_ category: QuickCategory) -> some View {
        let isSelected = category == current
        return Button { withAnimation(motion) { selection = category } } label: {
            // 굵기가 바뀌어도 옆 글자가 밀리지 않도록 굵은 글자의 자리를 미리 잡는다.
            Text(category.label).fontWeight(.bold).hidden()
                .overlay { Text(category.label).fontWeight(isSelected ? .bold : .medium).foregroundStyle(isSelected ? Theme.text : Theme.muted) }
                .font(.title3)
                .frame(maxHeight: .infinity)
                .overlay(alignment: .bottom) {
                    if isSelected { Capsule().fill(Theme.brandBright).frame(height: 3).matchedGeometryEffect(id: "underline", in: underline) }
                }
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .id(category)
        .accessibilityLabel(category.label)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
        .accessibilityIdentifier("category-\(category.id)")
    }
}
