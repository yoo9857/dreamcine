import SwiftUI

struct GenreTile: View {
    let genre: Genre
    let isSelected: Bool
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            Color.clear.aspectRatio(0.78, contentMode: .fit)
                .overlay { Image("Genre/\(genre.rawValue)").resizable().scaledToFill().scaleEffect(isSelected ? 1.08 : 1).saturation(isSelected ? 1 : 0.55) }
                .overlay { LinearGradient(colors: [.black.opacity(0.1), .black.opacity(0.8)], startPoint: .top, endPoint: .bottom) }
                .overlay(alignment: .bottomLeading) { Text(genre.label).font(.headline.weight(.heavy)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.7).padding(12) }
                .overlay(alignment: .topTrailing) {
                    if isSelected { Image(systemName: "checkmark").font(.caption.weight(.black)).foregroundStyle(.white).frame(width: 26, height: 26).background(Theme.brand, in: .circle).padding(9).transition(.scale.combined(with: .opacity)) }
                }
                .clipShape(.rect(cornerRadius: 18))
                .overlay { RoundedRectangle(cornerRadius: 18).strokeBorder(isSelected ? Theme.brandBright : .white.opacity(0.1), lineWidth: isSelected ? 3 : 1) }
                .animation(.snappy(duration: 0.25), value: isSelected)
        }
        .buttonStyle(.card)
        .accessibilityLabel(genre.label).accessibilityAddTraits(isSelected ? .isSelected : []).accessibilityIdentifier("genre-\(genre.rawValue)")
    }
}

struct FormatRow: View {
    let type: WorkType
    let isSelected: Bool
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            HStack(spacing: 16) {
                Image(systemName: symbol).font(.title3.weight(.semibold)).foregroundStyle(isSelected ? .white : Theme.brandBright)
                    .frame(width: 48, height: 48).background(isSelected ? Theme.brand : Theme.brand.opacity(0.16), in: .rect(cornerRadius: 14))
                VStack(alignment: .leading, spacing: 3) {
                    Text(type.label).font(.headline).foregroundStyle(Theme.text)
                    Text(detail).font(.subheadline).foregroundStyle(Theme.secondary)
                }
                Spacer(minLength: 0)
                Image(systemName: isSelected ? "checkmark.circle.fill" : "circle").font(.title2).foregroundStyle(isSelected ? Theme.brandBright : Theme.muted.opacity(0.6))
            }
            .padding(14).background(.white.opacity(isSelected ? 0.13 : 0.06), in: .rect(cornerRadius: Theme.Radius.large))
            .overlay { RoundedRectangle(cornerRadius: Theme.Radius.large).strokeBorder(isSelected ? Theme.brandBright : .white.opacity(0.08), lineWidth: isSelected ? 2 : 1) }
            .animation(.snappy(duration: 0.2), value: isSelected)
        }
        .buttonStyle(.card)
        .accessibilityElement(children: .combine).accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton).accessibilityIdentifier("format-\(type.rawValue)")
    }

    private var symbol: String {
        switch type {
        case .film: "film.fill"
        case .series: "square.stack.fill"
        case .shortForm: "rectangle.portrait.fill"
        case .musicVideo: "music.note"
        case .commercial: "megaphone.fill"
        case .other: "play.fill"
        }
    }

    private var detail: String {
        switch type {
        case .film: "한 편으로 끝나는 이야기"
        case .series: "회차마다 이어지는 이야기"
        case .shortForm: "세로로 보는 짧은 영상"
        case .musicVideo: "음악과 함께 보는 영상"
        case .commercial: "감각적인 광고 영상"
        case .other: "그 밖의 영상"
        }
    }
}

struct BuildingView: View {
    let genres: [Genre]
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isSpread = false

    var body: some View {
        VStack(spacing: 34) {
            ZStack {
                ForEach(Array(genres.prefix(5).enumerated()), id: \.element) { index, genre in
                    let offset = Double(index) - Double(min(genres.count, 5) - 1) / 2
                    Image("Genre/\(genre.rawValue)").resizable().scaledToFill().frame(width: 130, height: 180).clipShape(.rect(cornerRadius: 18))
                        .shadow(color: .black.opacity(0.5), radius: 14, y: 8)
                        .rotationEffect(.degrees(isSpread ? offset * 9 : 0)).offset(x: isSpread ? offset * 44 : 0, y: isSpread ? abs(offset) * 10 : 0)
                }
            }
            .frame(height: 220).accessibilityHidden(true)
            VStack(spacing: 10) {
                Text("취향에 맞는 작품을 고르고 있어요").font(.title2.bold()).foregroundStyle(Theme.text)
                Text(genres.isEmpty ? "곧 시작할게요" : genres.prefix(3).map(\.label).joined(separator: ", ")).font(.subheadline).foregroundStyle(Theme.secondary)
            }
            ProgressView().tint(.white)
        }
        .padding()
        .onAppear { withAnimation(reduceMotion ? nil : .spring(duration: 0.8, bounce: 0.35)) { isSpread = true } }
    }
}
