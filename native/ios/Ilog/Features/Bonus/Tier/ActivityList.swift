import SwiftUI

struct ActivityList: View {
    let canCreate: Bool
    @Environment(Router.self) private var router

    var body: some View {
        VStack(spacing: 10) {
            ForEach(TierPolicy.Activity.allCases) { activity in row(activity) }
        }
        .padding(.horizontal, 16)
    }

    private func row(_ activity: TierPolicy.Activity) -> some View {
        HStack(spacing: 14) {
            Image(systemName: activity.symbol).font(.headline).foregroundStyle(Theme.brandBright)
                .frame(width: 46, height: 46).background(Theme.brand.opacity(0.16), in: .rect(cornerRadius: Theme.Radius.medium)).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text(activity.title).font(.headline).foregroundStyle(Theme.text)
                Text("\(activity.unit) +\(activity.weight)점").font(.subheadline).foregroundStyle(Theme.muted)
            }
            Spacer(minLength: 0)
            if let action = action(for: activity) { Button(action.0, action: action.1).buttonStyle(.quiet) }
        }
        .padding(14).background(Theme.elevated, in: .rect(cornerRadius: Theme.Radius.large))
        .accessibilityElement(children: .contain)
    }

    /// 지금 바로 할 수 있는 활동에만 버튼을 둔다.
    private func action(for activity: TierPolicy.Activity) -> (String, () -> Void)? {
        switch activity {
        case .watchHours: ("보러 가기", { router.tab = .recommend })
        case .commentsPosted, .likesGiven: ("작품 고르기", { router.tab = .quickWatch })
        case .episodesPublished: (canCreate ? "올리기" : "알아보기", { router.open(.studio) })
        case .accountAgeDays, .followerCount, .viewsPerHundred: nil
        }
    }
}

private extension TierPolicy.Activity {
    var title: String {
        switch self {
        case .watchHours: "작품 보기"
        case .commentsPosted: "댓글 남기기"
        case .likesGiven: "좋아요 누르기"
        case .accountAgeDays: "함께한 날"
        case .episodesPublished: "내 작품 공개하기"
        case .followerCount: "팔로워 늘리기"
        case .viewsPerHundred: "내 작품 조회"
        }
    }

    var unit: String {
        switch self {
        case .watchHours: "1시간마다"
        case .commentsPosted, .likesGiven: "1개마다"
        case .accountAgeDays: "하루마다"
        case .episodesPublished: "1편마다"
        case .followerCount: "1명마다"
        case .viewsPerHundred: "100회마다"
        }
    }

    var symbol: String {
        switch self {
        case .watchHours: "play.circle.fill"
        case .commentsPosted: "bubble.left.fill"
        case .likesGiven: "heart.fill"
        case .accountAgeDays: "calendar"
        case .episodesPublished: "film.fill"
        case .followerCount: "person.2.fill"
        case .viewsPerHundred: "eye.fill"
        }
    }
}
