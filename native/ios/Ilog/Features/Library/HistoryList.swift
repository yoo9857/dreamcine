import SwiftUI

struct HistoryList: View {
    @Environment(WatchHistory.self) private var history
    @Environment(Router.self) private var router
    @State private var confirmsClear = false

    var body: some View {
        if history.entries.isEmpty {
            PromptView(symbol: "clock.arrow.circlepath", title: "아직 본 작품이 없어요", message: "보다 멈춘 작품이 여기에 모이고, 멈춘 곳부터 이어서 볼 수 있어요.",
                       action: ("추천 작품 보기", { router.tab = .recommend }))
        } else {
            LazyVStack(spacing: 18) {
                SectionHeader(title: "최근 본 작품", action: ("모두 지우기", { confirmsClear = true }))
                ForEach(history.entries) { entry in row(entry) }.padding(.horizontal, Theme.gutter)
            }
            .confirmationDialog("시청 기록을 모두 지울까요?", isPresented: $confirmsClear, titleVisibility: .visible) {
                Button("모두 지우기", role: .destructive) { withAnimation { history.clear() } }
            } message: {
                Text("이 기기에 남은 기록과 이어보기 위치가 사라져요.")
            }
        }
    }

    private func row(_ entry: HistoryEntry) -> some View {
        let ref = EpisodeRef(entry, from: "history")
        return HStack(spacing: 14) {
            NavigationLink(value: Route.watch(ref)) {
                HStack(spacing: 14) {
                    Thumbnail(url: entry.thumbUrl, progress: entry.isCompleted ? 1 : entry.progress, radius: Theme.Radius.small)
                        .frame(width: 142).zoomSource(ref.origin)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(entry.title).font(.headline).foregroundStyle(Theme.text).lineLimit(2).multilineTextAlignment(.leading)
                        if let creator = entry.creator { Text(creator.displayName).font(.footnote).foregroundStyle(Theme.secondary) }
                        Text(entry.isResumable ? "\(Format.duration(max(0, entry.duration - entry.position))) 남음" : Format.relative(entry.watchedAt))
                            .font(.footnote).foregroundStyle(Theme.muted)
                    }
                    Spacer(minLength: 0)
                }
            }
            .buttonStyle(.card)
            Menu {
                Button("기록에서 지우기", systemImage: "trash", role: .destructive) { withAnimation { history.remove(entry.id) } }
            } label: {
                Image(systemName: "ellipsis").foregroundStyle(Theme.muted).frame(width: 44, height: 44)
            }
            .accessibilityLabel("\(entry.title) 메뉴")
        }
    }
}
