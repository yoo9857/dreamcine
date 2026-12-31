import SwiftUI

struct CreatorRow: View {
    let creator: PublicUser

    var body: some View {
        HStack(spacing: 12) {
            NavigationLink(value: Route.creator(creator)) {
                HStack(spacing: 12) {
                    Avatar(url: creator.avatarUrl, name: creator.displayName, size: 46)
                    VStack(alignment: .leading, spacing: 2) {
                        UserName(user: creator)
                        Text("@\(creator.handle)").font(.footnote).foregroundStyle(Theme.muted)
                    }
                }
            }
            .buttonStyle(.card)
            Spacer()
            FollowButton(handle: creator.handle)
        }
        .padding(.horizontal, Theme.gutter)
    }
}
