import SwiftUI

/// 다시 찾게 되는 것들: 보던 작품, 받아 둔 작품, 좋아요한 작품, 팔로우한 크리에이터의 작품.
struct LibraryView: View {
    enum Shelf: String, CaseIterable, Identifiable {
        case history, downloads, liked, following
        var id: Self { self }
        var label: String {
            switch self {
            case .history: "시청 기록"
            case .downloads: "다운로드"
            case .liked: "좋아요"
            case .following: "팔로잉"
            }
        }
    }

    @Environment(RewardsStore.self) private var rewards
    @Environment(DownloadStore.self) private var downloads
    @State private var shelf: Shelf = .history

    /// 다운로드는 VIP 제도가 있거나 받아 둔 것이 있을 때만 보인다.
    private var shelves: [Shelf] { Shelf.allCases.filter { $0 != .downloads || rewards.rewards != nil || !downloads.mine.isEmpty } }

    var body: some View {
        ScrollView {
            VStack(spacing: 22) {
                ChipBar(values: shelves, selection: $shelf, label: \.label)
                switch shelf {
                case .history: HistoryList()
                case .downloads: DownloadList()
                case .liked: MemberWorks(kind: .liked)
                case .following: MemberWorks(kind: .following)
                }
            }
            .padding(.vertical, 12)
        }
        .scrollIndicators(.hidden)
        .navigationTitle("보관함").toolbarTitleDisplayMode(.inline)
    }
}
