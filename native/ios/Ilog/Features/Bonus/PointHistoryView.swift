import SwiftUI

/// 포인트가 들어오고 나간 내역. 날짜마다 묶어 통장처럼 보여 준다.
struct PointHistoryView: View {
    @Environment(RewardsStore.self) private var store
    @State private var list: PagedList<PointHistoryEntry>?

    var body: some View {
        ScrollView {
            // 빈 Group 에서는 `.onAppear` 가 불리지 않는다.
            ZStack {
                if let list {
                    PagedContent(list: list) { days(list) } skeleton: { RowSkeleton(count: 8).padding(Theme.gutter) } empty: {
                        PromptView(symbol: "p.circle.fill", title: "아직 내역이 없어요", message: "출석하거나 룰렛을 돌리면 여기에 쌓여요.")
                    }
                }
            }
            .frame(maxWidth: 640).frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden).background(Theme.background)
        .navigationTitle("포인트 내역").toolbarTitleDisplayMode(.inline)
        .onAppear { if list == nil { list = PagedList(fetch: { [store] in try await store.history(cursor: $0) }) } }
        .task(id: list == nil) { await list?.loadIfNeeded() }
        .refreshable { await list?.reload() }
    }

    private func days(_ list: PagedList<PointHistoryEntry>) -> some View {
        LazyVStack(alignment: .leading, spacing: 0) {
            ForEach(Dictionary(grouping: list.items) { Calendar.current.startOfDay(for: $0.createdAt) }.sorted { $0.key > $1.key }, id: \.key) { day, entries in
                HStack {
                    Text(day.formatted(.dateTime.month().day().weekday(.wide).locale(.korean))).font(.footnote.weight(.semibold)).foregroundStyle(Theme.muted)
                    Spacer()
                    let sum = entries.reduce(0) { $0 + $1.amount }
                    Text(sum.signed).font(.footnote.weight(.semibold)).monospacedDigit().foregroundStyle(Theme.muted)
                }
                .padding(.top, 24).padding(.bottom, 6).accessibilityElement(children: .combine)
                ForEach(entries) { entry in PointRow(entry: entry).task { await list.loadMore(near: entry) } }
            }
        }
        .padding(.horizontal, Theme.gutter).padding(.bottom, 32)
    }
}

private struct PointRow: View {
    let entry: PointHistoryEntry

    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: symbol).font(.subheadline.weight(.semibold)).foregroundStyle(entry.amount < 0 ? Theme.secondary : Theme.brandBright)
                .frame(width: 42, height: 42).background((entry.amount < 0 ? Color.white.opacity(0.07) : Theme.brand.opacity(0.16)), in: .circle)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.body.weight(.medium)).foregroundStyle(Theme.text).lineLimit(1)
                Text(entry.createdAt.formatted(.dateTime.hour().minute().locale(.korean))).font(.caption).foregroundStyle(Theme.muted)
            }
            Spacer(minLength: 8)
            Text(entry.amount.signed).font(.headline).monospacedDigit().foregroundStyle(entry.amount < 0 ? Theme.text : Theme.brandBright)
        }
        .frame(minHeight: 60).accessibilityElement(children: .combine)
    }

    private var title: String {
        switch entry.kind {
        case .attendance: "출석체크"
        case .roulette: "행운 룰렛"
        case .ad: "광고 시청"
        case .unlock: entry.episode.map { "\($0.title) 열기" } ?? "회차 열기"
        case .mission: "시청과 알림 보너스"
        case .unknown: "포인트"
        }
    }

    private var symbol: String {
        switch entry.kind {
        case .attendance: "calendar"
        case .roulette: "circle.hexagongrid.fill"
        case .ad: "play.rectangle.fill"
        case .unlock: "lock.open.fill"
        case .mission: "gift.fill"
        case .unknown: "p.circle.fill"
        }
    }
}

private extension Int {
    var signed: String { "\(self > 0 ? "+" : "")\(formatted(.number.locale(.korean)))P" }
}
