import SwiftUI

/// iPhone 은 한 줄에 하나, iPad 는 폭에 맞춰 여러 칸.
struct FeedGrid: View {
    let items: [FeedItem]
    let place: String
    var onAppear: (FeedItem) async -> Void = { _ in }

    static let columns = [GridItem(.adaptive(minimum: 300, maximum: 520), spacing: 20, alignment: .top)]

    var body: some View {
        LazyVGrid(columns: Self.columns, spacing: 30) {
            ForEach(items) { item in
                FeedCard(item: item, place: place).task { await onAppear(item) }
            }
        }
        .padding(.horizontal, Theme.gutter)
    }
}

struct FeedGridSkeleton: View {
    var body: some View {
        LazyVGrid(columns: FeedGrid.columns, spacing: 30) {
            ForEach(0..<4, id: \.self) { _ in
                VStack(alignment: .leading, spacing: 12) {
                    SkeletonBlock(radius: Theme.Radius.medium).aspectRatio(16 / 9, contentMode: .fit)
                    HStack(spacing: 12) {
                        SkeletonBlock(radius: 19).frame(width: 38, height: 38)
                        VStack(alignment: .leading, spacing: 8) {
                            SkeletonBlock().frame(width: 180, height: 15)
                            SkeletonBlock().frame(width: 120, height: 12)
                        }
                    }
                }
            }
        }
        .padding(.horizontal, Theme.gutter)
        .accessibilityElement(children: .ignore).accessibilityLabel("불러오는 중")
    }
}
