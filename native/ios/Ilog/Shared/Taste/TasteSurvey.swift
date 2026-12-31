import SwiftUI

/// 추천을 처음 열 때 한 번 묻는 취향. 건너뛰어도 되고, 설정에서 다시 고를 수 있다.
struct TasteSurvey: View {
    private enum Step: Int, CaseIterable { case genres, formats, building }

    var initial = TasteProfile()
    let onFinish: (TasteProfile) -> Void

    @Environment(\.api) private var api
    @Environment(Preferences.self) private var preferences
    @State private var step: Step = .genres
    @State private var profile = TasteProfile()

    private static let formats: [WorkType] = [.film, .series, .shortForm, .musicVideo, .commercial]

    var body: some View {
        VStack(spacing: 0) {
            if step != .building { header }
            ZStack {
                switch step {
                case .genres: genres.transition(.move(edge: .leading).combined(with: .opacity))
                case .formats: formats.transition(.move(edge: .trailing).combined(with: .opacity))
                case .building: BuildingView(genres: Genre.allCases.filter(profile.genres.contains)).transition(.opacity)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .background { Theme.background.ignoresSafeArea() }
        .safeAreaInset(edge: .bottom) { if step != .building { footer } }
        .animation(.snappy(duration: 0.35), value: step)
        .sensoryFeedback(.selection, trigger: profile)
        .onAppear { profile = initial }
    }

    private var header: some View {
        VStack(spacing: 18) {
            HStack {
                Button { step = .genres } label: { Image(systemName: "chevron.left").font(.headline).frame(width: 44, height: 44) }
                    .opacity(step == .formats ? 1 : 0).disabled(step != .formats).accessibilityLabel("이전")
                Spacer()
                HStack(spacing: 6) {
                    ForEach([Step.genres, .formats], id: \.self) { Capsule().fill($0.rawValue <= step.rawValue ? Theme.brandBright : .white.opacity(0.2)).frame(width: 34, height: 4) }
                }
                .accessibilityElement(children: .ignore).accessibilityLabel("2단계 중 \(step.rawValue + 1)단계")
                Spacer()
                Button("건너뛰기") { onFinish(TasteProfile()) }.font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary).frame(minWidth: 44, minHeight: 44).accessibilityIdentifier("taste-skip")
            }
            VStack(spacing: 8) {
                Text(step == .genres ? "어떤 장르를 좋아하세요?" : "어떤 작품을 즐겨 보세요?").font(.title.bold()).tracking(-0.3).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
                Text(step == .genres ? "고른 장르의 작품을 먼저 보여 드려요." : "여러 개를 골라도 돼요.").font(.subheadline).foregroundStyle(Theme.secondary)
            }
        }
        .padding(.horizontal, 16).padding(.bottom, 18)
    }

    private var genres: some View {
        ScrollView {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 104, maximum: 180), spacing: 10)], spacing: 10) {
                ForEach(Genre.allCases) { genre in
                    GenreTile(genre: genre, isSelected: profile.genres.contains(genre)) { profile.genres.formSymmetricDifference([genre]) }
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 16).frame(maxWidth: 760).frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
    }

    private var formats: some View {
        ScrollView {
            VStack(spacing: 10) {
                ForEach(Self.formats, id: \.self) { type in
                    FormatRow(type: type, isSelected: profile.formats.contains(type)) { profile.formats.formSymmetricDifference([type]) }
                }
            }
            .padding(.horizontal, 16).frame(maxWidth: 560).frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
    }

    private var footer: some View {
        Button {
            if step == .genres { step = .formats } else { step = .building; Task { await build() } }
        } label: {
            Text(step == .formats ? "내 추천 만들기" : profile.genres.isEmpty ? "하나 이상 골라 주세요" : "\(profile.genres.count)개 골랐어요, 다음").frame(maxWidth: .infinity).contentTransition(.numericText())
        }
        .buttonStyle(.primary).disabled(step == .genres && profile.genres.isEmpty).accessibilityIdentifier("taste-next")
        .padding(.horizontal, 22).padding(.vertical, 14).frame(maxWidth: 560).frame(maxWidth: .infinity)
        .background { LinearGradient(colors: [Theme.background.opacity(0), Theme.background], startPoint: .top, endPoint: .init(x: 0.5, y: 0.3)).ignoresSafeArea() }
    }

    /// 고른 장르의 작품을 실제로 찾는 동안 보여 주는 화면. 너무 빨리 끝나 번쩍이지 않게 잠깐은 머문다.
    private func build() async {
        async let pause: Void? = try? Task.sleep(for: .milliseconds(1100))
        preferences.genreWorks = await api.works(in: profile.genres)
        _ = await pause
        onFinish(profile)
    }
}
