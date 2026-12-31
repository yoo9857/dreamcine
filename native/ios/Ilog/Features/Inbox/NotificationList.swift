import SwiftUI

struct NotificationList: View {
    @Environment(\.api) private var api
    @Environment(InboxStore.self) private var inbox
    @Environment(Router.self) private var router
    @State private var list: PagedList<AppNotification>?

    var body: some View {
        // 빈 Group 에 붙인 task 는 불리지 않으므로 항상 있는 틀을 쓴다.
        ZStack {
            if let list {
                PagedContent(list: list) {
                    LazyVStack(spacing: 4) {
                        ForEach(list.items) { item in row(item).task { await list.loadMore(near: item) } }
                    }
                } skeleton: {
                    RowSkeleton().padding(Theme.gutter)
                } empty: {
                    PromptView(symbol: "bell.fill", title: "새 알림이 없어요", message: "팔로우한 크리에이터의 새 작품과 내 댓글의 답글을 알려 드릴게요.")
                }
            }
        }
        .task {
            guard list == nil else { return }
            let api = api
            let fresh = PagedList<AppNotification> { try await api.send(.notifications(cursor: $0)) }
            list = fresh
            await fresh.loadIfNeeded()
            await markRead(fresh)
        }
    }

    private func markRead(_ list: PagedList<AppNotification>) async {
        let ids = list.items.filter { $0.readAt == nil }.map(\.id)
        guard !ids.isEmpty else { return }
        // 서버 한도는 한 번에 100개. 실패해도 다음에 다시 읽음 처리된다.
        if (try? await api.send(.markRead(Array(ids.prefix(100))))) != nil { inbox.notificationsSeen() }
    }

    private func row(_ item: AppNotification) -> some View {
        Button { open(item) } label: {
            HStack(alignment: .top, spacing: 14) {
                Image(systemName: item.symbol).font(.headline).foregroundStyle(item.isProblem ? Theme.danger : Theme.brandBright)
                    .frame(width: 44, height: 44).background(.white.opacity(0.07), in: .circle)
                VStack(alignment: .leading, spacing: 4) {
                    Text(item.message).font(.subheadline.weight(item.readAt == nil ? .semibold : .regular)).foregroundStyle(Theme.text).multilineTextAlignment(.leading)
                    Text(Format.relative(item.createdAt)).font(.footnote).foregroundStyle(Theme.muted)
                }
                .frame(minHeight: 44)
                Spacer(minLength: 0)
                if item.readAt == nil { Circle().fill(Theme.brandBright).frame(width: 8, height: 8).padding(.top, 18).accessibilityLabel("읽지 않음") }
            }
            .padding(.horizontal, Theme.gutter).padding(.vertical, 10)
        }
        .buttonStyle(.card)
    }

    private func open(_ item: AppNotification) {
        if let id = item.payload.episodeId {
            router.open(.watch(EpisodeRef(id: id)))
        } else if let id = item.payload.seriesId {
            router.open(.series(id: id, title: nil, creator: nil))
        } else if item.isStudioWork {
            router.open(.studio)
        }
    }
}
