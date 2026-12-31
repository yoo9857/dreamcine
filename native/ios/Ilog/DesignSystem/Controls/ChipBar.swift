import SwiftUI

/// 가로로 고르는 알약 모양 선택줄.
struct ChipBar<Value: Hashable & Identifiable>: View {
    let values: [Value]
    @Binding var selection: Value
    let label: (Value) -> String

    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8) {
                ForEach(values) { value in
                    Button(label(value)) { withAnimation(.snappy) { selection = value } }
                        .buttonStyle(.chip(isSelected: value == selection))
                        .accessibilityAddTraits(value == selection ? .isSelected : [])
                }
            }
            .padding(.horizontal, Theme.gutter)
        }
        .scrollIndicators(.hidden)
        .sensoryFeedback(.selection, trigger: selection)
    }
}
