import SwiftUI

/// 관람 연령 고르기. 첫 실행과 설정이 같은 것을 쓴다.
struct AudiencePicker: View {
    @Binding var selection: Audience?

    var body: some View {
        VStack(spacing: 10) {
            ForEach(Audience.allCases) { audience in
                let isSelected = audience == selection
                Button { withAnimation(.snappy(duration: 0.2)) { selection = audience } } label: {
                    HStack(spacing: 16) {
                        RatingMark(audience: audience)
                        VStack(alignment: .leading, spacing: 3) {
                            Text(audience.ageLabel).font(.headline).foregroundStyle(Theme.text)
                            Text(audience.ratingLabel).font(.subheadline).foregroundStyle(Theme.secondary)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: isSelected ? "checkmark.circle.fill" : "circle").font(.title2).foregroundStyle(isSelected ? Theme.brandBright : Theme.muted.opacity(0.6))
                    }
                    .padding(.horizontal, 16).frame(minHeight: 76)
                    .background(.white.opacity(isSelected ? 0.13 : 0.06), in: .rect(cornerRadius: Theme.Radius.large))
                    .overlay { RoundedRectangle(cornerRadius: Theme.Radius.large).strokeBorder(isSelected ? Theme.brandBright : .white.opacity(0.08), lineWidth: isSelected ? 2 : 1) }
                }
                .buttonStyle(.card)
                .accessibilityElement(children: .combine).accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
                .accessibilityIdentifier("audience-\(audience.rawValue)")
            }
        }
        .sensoryFeedback(.selection, trigger: selection)
    }
}

/// 국내 영상물에서 익숙한 등급 색. 전체 초록, 12 파랑, 15 노랑, 19 빨강.
struct RatingMark: View {
    let audience: Audience

    var body: some View {
        Text(text).font(.headline.weight(.heavy)).foregroundStyle(audience == .fifteen ? .black : .white)
            .frame(width: 46, height: 46).background(color, in: .rect(cornerRadius: 12)).accessibilityHidden(true)
    }

    private var text: String {
        switch audience {
        case .child: "전체"
        case .twelve: "12"
        case .fifteen: "15"
        case .adult: "19"
        }
    }

    private var color: Color {
        switch audience {
        case .child: Color(hex: 0x1E8E4E)
        case .twelve: Color(hex: 0x1F6FD6)
        case .fifteen: Color(hex: 0xF2B21B)
        case .adult: Color(hex: 0xD3121B)
        }
    }
}
