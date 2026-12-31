import SwiftUI

/// 목록의 네 상태(불러오는 중, 비었음, 실패, 내용)를 한 곳에서 그린다.
struct PagedContent<Item: Identifiable & Decodable & Sendable, Content: View, Skeleton: View, Empty: View>: View where Item.ID: Sendable {
    let list: PagedList<Item>
    @ViewBuilder let content: Content
    @ViewBuilder let skeleton: Skeleton
    @ViewBuilder let empty: Empty

    var body: some View {
        switch list.phase {
        case .idle, .loading: skeleton
        case .failed(let error): FailureView(error: error) { await list.reload() }.frame(minHeight: 320)
        case .loaded where list.items.isEmpty: empty.frame(maxWidth: .infinity, minHeight: 260)
        case .loaded:
            content
            PageFooter(list: list)
        }
    }
}

private struct PageFooter<Item: Identifiable & Decodable & Sendable>: View where Item.ID: Sendable {
    let list: PagedList<Item>

    var body: some View {
        if list.isLoadingMore {
            ProgressView().frame(maxWidth: .infinity).padding()
        } else if let error = list.moreError {
            VStack(spacing: 8) {
                Text(error.userMessage).font(.footnote).foregroundStyle(Theme.secondary).multilineTextAlignment(.center)
                AsyncButton("이어서 불러오기") { await list.loadMore() }.buttonStyle(.quiet)
            }
            .frame(maxWidth: .infinity).padding()
        }
    }
}
