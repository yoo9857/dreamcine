import SwiftUI

struct WatchView: View {
    let episode: EpisodeRef
    @Environment(\.api) private var api
    @Environment(PlayerPool.self) private var players
    @State private var models: Models?

    private struct Models { let player: PlayerModel; let info: WatchModel; let comments: CommentsModel }

    var body: some View {
        Group {
            if let models {
                WatchContent(ref: episode, player: models.player, model: models.info, comments: models.comments)
            } else {
                Theme.background
            }
        }
        .onAppear {
            guard models == nil else { return }
            let info = WatchModel(ref: episode, api: api)
            models = Models(player: players.player(for: episode) { info.reference }, info: info, comments: CommentsModel(episodeID: episode.id, api: api))
        }
        .toolbar(.hidden, for: .tabBar)
        .toolbarTitleDisplayMode(.inline)
        .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
    }
}
