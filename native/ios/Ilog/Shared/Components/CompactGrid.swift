import SwiftUI

/// 한 화면에 여러 작품이 들어오는 촘촘한 격자. iPhone 은 두 칸, iPad 는 폭에 맞춰 늘어난다.
struct CompactGrid: View {
    let items: [FeedItem]
    let place: String
    var onAppear: (FeedItem) async -> Void = { _ in }

    static let columns = [GridItem(.adaptive(minimum: 158, maximum: 260), spacing: 12, alignment: .top)]

    var body: some View {
        LazyVGrid(columns: Self.columns, spacing: 22) {
            ForEach(items) { item in
                WorkTile(item: item, place: place, showsSignals: true).accessibilityIdentifier("card-\(item.id)").task { await onAppear(item) }
            }
        }
        .padding(.horizontal, 16)
    }
}

struct CompactGridSkeleton: View {
    var body: some View {
        LazyVGrid(columns: CompactGrid.columns, spacing: 22) {
            ForEach(0..<6, id: \.self) { _ in
                VStack(alignment: .leading, spacing: 8) {
                    SkeletonBlock(radius: Theme.Radius.medium).aspectRatio(16 / 10, contentMode: .fit)
                    SkeletonBlock().frame(width: 110, height: 13)
                    SkeletonBlock().frame(width: 74, height: 11)
                }
            }
        }
        .padding(.horizontal, 16)
        .accessibilityElement(children: .ignore).accessibilityLabel("불러오는 중")
    }
}
