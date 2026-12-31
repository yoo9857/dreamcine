import SwiftUI

struct SearchResultRow: View {
    let result: SearchResult

    var body: some View {
        Group {
            if let page = result.partnerPage {
                Link(destination: page) { row }.accessibilityHint("웹 브라우저에서 열려요")
            } else {
                NavigationLink(value: route) { row }
            }
        }
        .buttonStyle(.card)
        .accessibilityElement(children: .combine)
    }

    private var row: some View {
        HStack(spacing: 14) {
            switch result {
            case .series(let hit):
                picture(hit.posterUrl)
                labels(hit.title, "시리즈 · \(hit.creator.displayName)")
            case .episode(let item):
                picture(item.thumbUrl)
                labels(item.title, item.caption)
            case .user(let user, let followers):
                Avatar(url: user.avatarUrl, name: user.displayName, size: 60)
                labels(user.displayName, "@\(user.handle) · 팔로워 \(Format.count(followers))명")
            }
            Spacer(minLength: 0)
            if result.partnerPage != nil { Image(systemName: "arrow.up.right.square").foregroundStyle(Theme.muted) }
        }
    }

    private var route: Route {
        switch result {
        case .series(let hit): .series(id: hit.id, title: hit.title, creator: hit.creator)
        case .episode(let item): .watch(EpisodeRef(item))
        case .user(let user, _): .creator(user)
        }
    }

    private func picture(_ url: URL?) -> some View {
        RemoteImage(url: url).frame(width: 128, height: 72).clipShape(.rect(cornerRadius: Theme.Radius.small))
    }

    private func labels(_ title: String, _ caption: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.headline).foregroundStyle(Theme.text).lineLimit(2).multilineTextAlignment(.leading)
            Text(caption).font(.footnote).foregroundStyle(Theme.muted).lineLimit(1)
        }
    }
}
