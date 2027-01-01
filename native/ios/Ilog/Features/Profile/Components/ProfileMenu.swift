import SwiftUI

struct ProfileMenu: View {
    let me: Me?
    @Environment(Router.self) private var router
    @Environment(RewardsStore.self) private var rewards

    private struct Item: Identifiable {
        let title: String
        let symbol: String
        var detail: String?
        let route: Route
        var id: String { title }
    }

    private var items: [Item] {
        var items: [Item] = []
        items.append(Item(title: "보관함", symbol: "rectangle.stack", detail: "기록, 좋아요, 팔로잉", route: .library))
        items.append(Item(title: "스튜디오", symbol: "video.badge.plus", detail: me?.role.canCreate == true ? nil : "내 작품 올리기", route: .studio))
        if let me {
            items.append(Item(title: "내 채널 보기", symbol: "person.crop.rectangle", route: .creator(PublicUser(handle: me.handle, displayName: me.displayName, avatarUrl: me.avatarUrl))))
            items.append(Item(title: "내 등급", symbol: "rosette", route: .tierPage))
        }
        return items + [Item(title: "검색", symbol: "magnifyingglass", route: .search)]
    }

    var body: some View {
        VStack(spacing: 0) {
            // 포인트 제도를 켠 서버에서만 보인다.
            if let vip = rewards.rewards?.vip, vip.isActive || rewards.offersVip {
                Button { router.sheet = .membership } label: {
                    HStack(spacing: 14) {
                        Image(systemName: "crown.fill").foregroundStyle(Theme.vipGradient).frame(width: 28)
                        Text(vip.isActive ? "VIP 구독 관리" : "ilog VIP").foregroundStyle(Theme.text)
                        Spacer()
                        Text(vip.isActive ? "이용 중" : "무제한, 광고 없음").font(.subheadline).foregroundStyle(Theme.muted)
                        Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Theme.muted)
                    }
                    .padding(.horizontal, 18).frame(minHeight: 58).overlay(alignment: .bottom) { Theme.line.frame(height: 1).padding(.leading, 60) }
                }
                .buttonStyle(.card).accessibilityIdentifier("profile-vip")
            }
            ForEach(items) { item in
                Button { router.open(item.route) } label: {
                    HStack(spacing: 14) {
                        Image(systemName: item.symbol).foregroundStyle(Theme.brandBright).frame(width: 28)
                        Text(item.title).foregroundStyle(Theme.text)
                        Spacer()
                        if let detail = item.detail { Text(detail).font(.subheadline).foregroundStyle(Theme.muted) }
                        Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Theme.muted)
                    }
                    .padding(.horizontal, 18).frame(minHeight: 58)
                    .overlay(alignment: .bottom) { if item.id != items.last?.id { Theme.line.frame(height: 1).padding(.leading, 60) } }
                }
                .buttonStyle(.card)
            }
        }
        .background(.white.opacity(0.06), in: .rect(cornerRadius: Theme.Radius.large))
        .padding(.horizontal, 16)
    }
}
