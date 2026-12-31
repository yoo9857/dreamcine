import SwiftUI

struct ConversationList: View {
    @Environment(\.api) private var api
    @Environment(EngagementStore.self) private var engagement
    @State private var list: PagedList<Conversation>?

    var body: some View {
        // 빈 Group 에 붙인 task 는 불리지 않으므로 항상 있는 틀을 쓴다.
        ZStack {
            if let list {
                PagedContent(list: list) {
                    LazyVStack(spacing: 4) {
                        ForEach(list.items.filter { !engagement.blocked.contains($0.other.handle) }) { item in
                            row(item).task { await list.loadMore(near: item) }
                        }
                    }
                } skeleton: {
                    RowSkeleton().padding(Theme.gutter)
                } empty: {
                    PromptView(symbol: "paperplane.fill", title: "아직 나눈 메시지가 없어요", message: "크리에이터의 채널에서 메시지를 보내 보세요.")
                }
            }
        }
        // 대화에서 돌아올 때마다 마지막 글과 읽음 표시를 맞춘다.
        .task {
            if list == nil {
                let api = api
                list = PagedList { try await api.send(.conversations(cursor: $0)) }
            }
            await list?.reload()
        }
    }

    private func row(_ item: Conversation) -> some View {
        NavigationLink(value: Route.conversation(id: item.id, other: item.other)) {
            HStack(spacing: 14) {
                Avatar(url: item.other.avatarUrl, name: item.other.displayName, size: 52)
                VStack(alignment: .leading, spacing: 4) {
                    HStack {
                        UserName(user: item.other)
                        Spacer()
                        Text(Format.relative(item.lastMessageAt)).font(.caption).foregroundStyle(Theme.muted)
                    }
                    HStack {
                        Text(item.lastMessageMine ? "나: \(item.lastMessagePreview)" : item.lastMessagePreview)
                            .font(.subheadline).foregroundStyle(item.unread > 0 ? Theme.text : Theme.muted).lineLimit(1)
                        Spacer()
                        if item.unread > 0 {
                            Text("\(item.unread)").font(.caption.bold()).foregroundStyle(.white).padding(.horizontal, 7).frame(minWidth: 22, minHeight: 22)
                                .background(Theme.brand, in: .capsule).accessibilityLabel("읽지 않은 메시지 \(item.unread)개")
                        }
                    }
                }
            }
            .padding(.horizontal, Theme.gutter).padding(.vertical, 10)
        }
        .buttonStyle(.card)
    }
}
