import SwiftUI

/// 아래에서 올라오는 회차 선택창. 회차가 많으면 번호판, 적으면 그림이 있는 목록으로 보여 준다.
struct EpisodePicker: View {
    let entry: Recommendation
    let model: RecommendModel
    let onPick: (Episode) -> Void

    @Environment(WatchHistory.self) private var history
    @Environment(\.dismiss) private var dismiss
    @State private var failure: APIError?
    @State private var group = 0

    /// 한 번에 보여 주는 번호 수.
    private static let groupSize = 30
    private static let gridThreshold = 12

    var body: some View {
        VStack(spacing: 0) {
            if let detail = model.episodes(of: entry.item) {
                header(detail)
                if detail.episodes.count > Self.gridThreshold { grid(detail) } else { list(detail) }
            } else if let failure {
                FailureView(error: failure, retry: load)
            } else {
                RowSkeleton(leading: .init(width: 120, height: 68), radius: Theme.Radius.small, count: 3).padding(20).padding(.top, 20)
                Spacer(minLength: 0)
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .presentationBackground(Theme.elevated)
        .presentationCornerRadius(28)
        .task { await load() }
    }

    private func load() async {
        failure = await model.loadSeries(of: entry.item)
        if let index = model.episodes(of: entry.item)?.episodes.firstIndex(where: { $0.id == entry.item.id }) { group = index / Self.groupSize }
    }

    private func header(_ detail: SeriesDetail) -> some View {
        HStack(spacing: 14) {
            RemoteImage(url: detail.series.posterUrl ?? entry.item.thumbUrl).frame(width: 54, height: 54).clipShape(.rect(cornerRadius: 12))
            VStack(alignment: .leading, spacing: 3) {
                Text(detail.series.title).font(.headline).foregroundStyle(Theme.text).lineLimit(1)
                Text("총 \(detail.episodes.count)화 · \(detail.series.isCompleted ? "완결" : "연재 중")").font(.subheadline).foregroundStyle(Theme.secondary)
            }
            Spacer(minLength: 0)
            Button { dismiss() } label: { Image(systemName: "xmark").font(.subheadline.weight(.bold)).foregroundStyle(Theme.secondary).frame(width: 44, height: 44) }.accessibilityLabel("닫기")
        }
        .padding(.leading, 20).padding(.trailing, 10).padding(.top, 24).padding(.bottom, 14)
        .overlay(alignment: .bottom) { Theme.line.frame(height: 1) }
    }

    // MARK: 목록

    private func list(_ detail: SeriesDetail) -> some View {
        ScrollView {
            LazyVStack(spacing: 6) {
                ForEach(detail.episodes) { episode in
                    let isCurrent = episode.id == entry.item.id
                    Button { onPick(episode) } label: {
                        HStack(spacing: 14) {
                            Thumbnail(url: episode.thumbUrl ?? detail.series.posterUrl ?? entry.item.thumbUrl, rating: episode.ageRating, progress: progress(episode), radius: Theme.Radius.small).frame(width: 120)
                            VStack(alignment: .leading, spacing: 4) {
                                Text("\(episode.number)화").font(.caption.weight(.bold)).foregroundStyle(Theme.brandBright)
                                Text(episode.title).font(.headline).foregroundStyle(Theme.text).lineLimit(2).multilineTextAlignment(.leading)
                                if isCurrent { Label("재생 중", systemImage: "waveform").font(.caption.weight(.semibold)).foregroundStyle(Theme.secondary) }
                            }
                            Spacer(minLength: 0)
                        }
                        .padding(10).background(isCurrent ? Color.white.opacity(0.09) : .clear, in: .rect(cornerRadius: 16)).contentShape(.rect)
                    }
                    .buttonStyle(.card)
                    .accessibilityElement(children: .combine).accessibilityAddTraits(isCurrent ? [.isButton, .isSelected] : .isButton).accessibilityIdentifier("episode-\(episode.number)")
                }
            }
            .padding(.horizontal, 10).padding(.vertical, 12)
        }
    }

    // MARK: 번호판

    private func grid(_ detail: SeriesDetail) -> some View {
        let groups = stride(from: 0, to: detail.episodes.count, by: Self.groupSize).map { Array(detail.episodes[$0..<min($0 + Self.groupSize, detail.episodes.count)]) }
        let shown = groups.indices.contains(group) ? groups[group] : groups[0]
        return VStack(spacing: 0) {
            if groups.count > 1 {
                ScrollView(.horizontal) {
                    HStack(spacing: 8) {
                        ForEach(groups.indices, id: \.self) { index in
                            Button("\(groups[index].first?.number ?? 0)~\(groups[index].last?.number ?? 0)화") { withAnimation(.snappy) { group = index } }.buttonStyle(.chip(isSelected: index == group))
                        }
                    }
                    .padding(.horizontal, 20).padding(.top, 14)
                }
                .scrollIndicators(.hidden)
            }
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 54), spacing: 10)], spacing: 10) {
                    ForEach(shown) { episode in number(episode) }
                }
                .padding(20)
            }
        }
    }

    private func number(_ episode: Episode) -> some View {
        let isCurrent = episode.id == entry.item.id
        return Button { onPick(episode) } label: {
            Text("\(episode.number)").font(.headline).monospacedDigit().foregroundStyle(isCurrent ? .white : Theme.text)
                .frame(maxWidth: .infinity, minHeight: 54)
                .background(isCurrent ? Theme.brand : .white.opacity(0.08))
                .overlay(alignment: .bottomLeading) {
                    if let progress = progress(episode) { GeometryReader { Theme.brandBright.frame(width: $0.size.width * progress) }.frame(height: 3) }
                }
                .clipShape(.rect(cornerRadius: 12))
        }
        .buttonStyle(.card)
        .accessibilityLabel("\(episode.number)화, \(episode.title)").accessibilityAddTraits(isCurrent ? .isSelected : []).accessibilityIdentifier("episode-\(episode.number)")
    }

    private func progress(_ episode: Episode) -> Double? { history.entry(for: episode.id).map { $0.isCompleted ? 1 : $0.progress } }
}
