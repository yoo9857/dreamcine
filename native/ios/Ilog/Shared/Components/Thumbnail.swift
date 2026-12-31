import SwiftUI

struct Thumbnail: View {
    let url: URL?
    var ratio: CGFloat = 16 / 9
    var duration: Int?
    var rating: AgeRating = .all
    var progress: Double?
    var radius: CGFloat = Theme.Radius.medium

    var body: some View {
        RemoteImage(url: url)
            .aspectRatio(ratio, contentMode: .fit)
            .overlay(alignment: .bottomTrailing) {
                HStack(spacing: 6) {
                    if let badge = rating.badge { tag(badge).accessibilityLabel("\(badge)세 이상") }
                    if let duration { tag(Format.duration(duration)).monospacedDigit() }
                }
                .padding(8)
            }
            .overlay(alignment: .bottom) {
                if let progress {
                    GeometryReader { proxy in
                        Theme.brandBright.frame(width: proxy.size.width * progress)
                    }
                    .frame(height: 4).background(.white.opacity(0.3))
                    .accessibilityHidden(true)
                }
            }
            .clipShape(.rect(cornerRadius: radius))
            .contentShape(.rect)
    }

    private func tag(_ text: String) -> some View {
        Text(text).font(.caption.weight(.semibold)).foregroundStyle(.white)
            .padding(.horizontal, 7).padding(.vertical, 3)
            .background(.black.opacity(0.7), in: .rect(cornerRadius: 6))
    }
}
