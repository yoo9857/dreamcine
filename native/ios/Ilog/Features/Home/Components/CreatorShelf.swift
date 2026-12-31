import SwiftUI

struct CreatorShelf: View {
    let creators: [PublicUser]

    var body: some View {
        VStack(spacing: 14) {
            SectionHeader(title: "지금 주목받는 크리에이터")
            Shelf(spacing: 18) {
                ForEach(creators) { creator in
                    NavigationLink(value: Route.creator(creator)) {
                        VStack(spacing: 8) {
                            Avatar(url: creator.avatarUrl, name: creator.displayName, size: 76)
                            Text(creator.displayName).font(.caption.weight(.semibold)).foregroundStyle(Theme.text).lineLimit(1)
                        }
                        .frame(width: 84)
                    }
                    .buttonStyle(.card)
                }
            }
        }
    }
}
