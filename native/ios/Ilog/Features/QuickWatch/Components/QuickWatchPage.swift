import SwiftUI

struct QuickWatchPage: View {
    let category: QuickCategory
    @Bindable var model: QuickWatchModel
    let isCurrent: Bool

    @Environment(EngagementStore.self) private var engagement
    @Environment(\.horizontalSizeClass) private var sizeClass
    @State private var tracker = FocusTracker()
    @State private var focusedRow: String?

    nonisolated private static let space = "quick-watch"
    private var isWide: Bool { sizeClass == .regular }
    private var rows: [QuickRow] {
        RowPlanner.rows(model.items(in: category, where: engagement.isVisible), pattern: RowPlanner.pattern(isWide: isWide), keepsOrder: model.sort == .popular)
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                heading
                PagedContent(list: model.list) {
                    cards
                } skeleton: {
                    QuickWatchSkeleton()
                } empty: {
                    PromptView(symbol: "film.fill", title: "아직 작품이 없어요", message: "새 작품이 올라오면 여기에 보여요.")
                }
            }
            .padding(.top, 14).padding(.bottom, 32)
            .coordinateSpace(.named(Self.space))
        }
        .scrollIndicators(.hidden)
        .onScrollGeometryChange(for: String?.self) { [tracker] geometry in
            tracker.focused(offset: geometry.contentOffset.y + geometry.contentInsets.top, viewport: geometry.containerSize.height - geometry.contentInsets.top - geometry.contentInsets.bottom, content: geometry.contentSize.height)
        } action: { _, id in
            focusedRow = id
        }
        .refreshable { await Task { await model.list.reload() }.value }
        .onChange(of: focusedRow) { focus() }
        .onChange(of: isCurrent, initial: true) { focus() }
        .onChange(of: model.sort) {
            // 줄이 새로 짜이므로 이전 위치를 잊고 첫 줄부터 다시 고른다.
            tracker.clear()
            focusedRow = nil
            model.stop()
            Task {
                await model.list.loadIfNeeded()
                focus()
            }
        }
    }

    private func focus() {
        guard isCurrent else { return }
        let rows = rows
        model.focus(rows.first { $0.id == focusedRow } ?? rows.first)
    }

    private var heading: some View {
        HStack {
            Text(model.sort.headline).font(.title3.bold()).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
            Spacer()
            Menu {
                Picker("정렬", selection: $model.sort) { ForEach(QuickWatchModel.Sort.allCases) { Text($0.label).tag($0) } }
            } label: {
                HStack(spacing: 5) { Text(model.sort.label); Image(systemName: "chevron.down").font(.caption2.weight(.bold)) }
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary).frame(minHeight: 44).contentShape(.rect)
            }
            .accessibilityLabel("정렬").accessibilityValue(model.sort.label).accessibilityIdentifier("sort")
        }
        .padding(.horizontal, Theme.gutter)
    }

    private var cards: some View {
        LazyVStack(spacing: 30) {
            ForEach(rows) { row in
                HStack(alignment: .top, spacing: 12) {
                    ForEach(row.items) { item in
                        PreviewCard(item: item, layout: .init(row: row, isWide: isWide), preview: model.preview?.episodeID == item.id ? model.preview : nil) { model.handOver(item.id) }
                            .task { await model.list.loadMore(near: item) }
                    }
                }
                // 넓은 화면에서는 여러 줄을 함께 보므로 어둡게 하지 않는다.
                .opacity(!isWide && isCurrent && model.focusedRow != nil && model.focusedRow != row.id ? 0.5 : 1)
                .animation(.easeOut(duration: 0.3), value: model.focusedRow)
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .named(Self.space)) } action: { tracker.place(row.id, at: $0) }
                .onDisappear { tracker.remove(row.id) }
            }
        }
        .padding(.horizontal, 12)
        .onAppear(perform: focus)
    }
}

private struct QuickWatchSkeleton: View {
    var body: some View {
        VStack(spacing: 34) {
            ForEach(0..<3, id: \.self) { _ in
                VStack(alignment: .leading, spacing: 14) {
                    SkeletonBlock(radius: Theme.Radius.large).aspectRatio(16 / 9, contentMode: .fit)
                    HStack(spacing: 12) {
                        SkeletonBlock(radius: 18).frame(width: 36, height: 36)
                        SkeletonBlock().frame(width: 150, height: 14)
                    }
                }
            }
        }
        .padding(.horizontal, 12)
        .accessibilityElement(children: .ignore).accessibilityLabel("불러오는 중")
    }
}
