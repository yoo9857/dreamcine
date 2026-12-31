import SwiftUI

/// 재생 막대 바로 위의 "에피소드 보기". 누르면 아래에서 회차를 고르는 창이 올라온다.
struct EpisodeBar: View {
    let entry: Recommendation
    let model: RecommendModel
    @State private var isPicking = false

    var body: some View {
        let detail = model.episodes(of: entry.item)
        Button { isPicking = true } label: {
            HStack(spacing: 10) {
                Image(systemName: "rectangle.stack.fill").font(.subheadline)
                Text("에피소드 보기").font(.subheadline.weight(.bold))
                if let summary = summary(detail) {
                    Text(summary).font(.footnote).foregroundStyle(.white.opacity(0.75)).lineLimit(1)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.up").font(.footnote.weight(.bold)).foregroundStyle(.white.opacity(0.75))
            }
            .foregroundStyle(.white).padding(.horizontal, 16).frame(minHeight: 46)
            .background(.white.opacity(0.16), in: .rect(cornerRadius: 14))
            .contentShape(.rect)
        }
        .buttonStyle(.card)
        .accessibilityLabel("에피소드 보기").accessibilityValue(summary(detail) ?? "").accessibilityIdentifier("episode-bar")
        .sheet(isPresented: $isPicking) {
            EpisodePicker(entry: entry, model: model) { episode in
                isPicking = false
                model.play(episode, in: entry.id)
            }
        }
    }

    private func summary(_ detail: SeriesDetail?) -> String? {
        guard let detail, let current = detail.episodes.first(where: { $0.id == entry.item.id }) else { return nil }
        return "\(current.number)화 / 총 \(detail.episodes.count)화"
    }
}
