import SwiftUI

struct EpisodeDescription: View {
    let episode: Episode
    @State private var isExpanded = false

    var body: some View {
        let text = episode.description ?? ""
        let disclosure = episode.aiDisclosure ?? ""
        if !text.isEmpty || !disclosure.isEmpty {
            Button { withAnimation(.snappy) { isExpanded.toggle() } } label: {
                VStack(alignment: .leading, spacing: 12) {
                    if !text.isEmpty { Text(text).font(.subheadline).foregroundStyle(Theme.text).lineLimit(isExpanded ? nil : 3) }
                    if !disclosure.isEmpty {
                        Label("AI 제작 표기: \(disclosure)", systemImage: "sparkles").font(.footnote).foregroundStyle(Theme.secondary).lineLimit(isExpanded ? nil : 1)
                    }
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16).background(.white.opacity(0.06), in: .rect(cornerRadius: Theme.Radius.medium))
            }
            .buttonStyle(.card)
            .accessibilityHint(isExpanded ? "" : "두 번 탭하면 모두 보여요")
            .padding(.horizontal, Theme.gutter)
        }
    }
}
