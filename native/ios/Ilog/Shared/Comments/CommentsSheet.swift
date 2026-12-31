import SwiftUI

/// 영상을 보면서 여는 댓글창.
struct CommentsSheet: View {
    let episodeID: String
    @Environment(\.api) private var api
    @State private var model: CommentsModel?

    var body: some View {
        NavigationStack {
            ScrollView {
                if let model { CommentList(model: model).padding(Theme.gutter) }
            }
            .safeAreaInset(edge: .bottom) { if let model { CommentComposer(model: model) } }
            .navigationTitle("댓글").toolbarTitleDisplayMode(.inline)
        }
        .presentationDetents([.fraction(0.65), .large])
        .presentationDragIndicator(.visible)
        .presentationBackground(Theme.elevated)
        .onAppear { if model == nil { model = CommentsModel(episodeID: episodeID, api: api) } }
    }
}
