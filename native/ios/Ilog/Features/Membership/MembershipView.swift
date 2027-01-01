import StoreKit
import SwiftUI

/// VIP 를 알리고, 사고, 관리하는 곳.
struct MembershipView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(SessionStore.self) private var session
    @Environment(RewardsStore.self) private var rewards
    @Environment(VipStore.self) private var store
    @Environment(Router.self) private var router
    @State private var isYearly = true
    @State private var message: String?
    @State private var isManaging = false

    private var selected: Product? { isYearly ? store.yearly ?? store.monthly : store.monthly ?? store.yearly }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 18) {
                    header
                    BenefitGrid()
                    if rewards.offersVip { plans }
                    InlineError(message: message)
                    small
                }
                .padding(.horizontal, 20).padding(.bottom, 24).frame(maxWidth: 560).frame(maxWidth: .infinity)
            }
            .scrollIndicators(.hidden).background(Theme.background)
            .safeAreaInset(edge: .bottom) { action.padding(.horizontal, 20).padding(.vertical, 12).frame(maxWidth: 560).frame(maxWidth: .infinity).bottomBar() }
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("닫기", systemImage: "xmark") { dismiss() } } }
            .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        }
        .task { await store.load() }
        .manageSubscriptionsSheet(isPresented: $isManaging)
        .onChange(of: isManaging) { if !isManaging { Task { await rewards.refresh() } } }
    }

    private var header: some View {
        VStack(spacing: 7) {
            Image(systemName: "crown.fill").font(.system(size: 38)).foregroundStyle(Theme.vipGradient).accessibilityHidden(true)
            Text(rewards.isVip ? "VIP를 이용하고 있어요" : "드림픽소 VIP").font(.title.weight(.heavy)).foregroundStyle(Theme.text).accessibilityAddTraits(.isHeader)
            Text(rewards.isVip ? period : "모든 드라마를 끊김 없이, 가장 선명하게").font(.subheadline).foregroundStyle(Theme.secondary).multilineTextAlignment(.center)
        }
        .padding(.top, 2)
    }

    private var period: String {
        guard let vip = rewards.rewards?.vip, let end = vip.expiresAt else { return "" }
        return "\(end.formatted(.dateTime.year().month().day().locale(.korean)))\(vip.willRenew ? "에 자동으로 이어져요" : "까지 쓸 수 있어요")"
    }

    @ViewBuilder private var plans: some View {
        switch store.phase {
        case .idle, .loading: SkeletonBlock(radius: 18).frame(height: 168)
        case .unavailable:
            VStack(spacing: 12) {
                Text("지금은 구독 상품을 불러올 수 없어요.").font(.subheadline).foregroundStyle(Theme.secondary)
                AsyncButton("다시 시도") { await store.load() }.buttonStyle(.quiet)
            }
        case .ready:
            VStack(spacing: 10) {
                if let yearly = store.yearly { PlanCard(product: yearly, isYearly: true, saving: store.yearlySaving, isSelected: isYearly) { isYearly = true } }
                if let monthly = store.monthly { PlanCard(product: monthly, isYearly: false, saving: nil, isSelected: !isYearly) { isYearly = false } }
            }
        }
    }

    @ViewBuilder private var action: some View {
        if rewards.isVip, rewards.rewards?.vip.store == .playStore {
            Link(destination: Links.playSubscriptions) { Text("Google Play에서 구독 관리").frame(maxWidth: .infinity) }.buttonStyle(.quiet)
        } else if rewards.isVip {
            Button { isManaging = true } label: { Text("구독 관리").frame(maxWidth: .infinity) }.buttonStyle(.quiet)
        } else if session.me == nil {
            Button { router.sheet = .signIn } label: { Text("로그인하고 시작하기").frame(maxWidth: .infinity) }.buttonStyle(.primary)
        } else if !rewards.offersVip {
            Text("지금은 VIP를 새로 시작할 수 없어요. 잠시 뒤 다시 확인해 주세요.").font(.subheadline).foregroundStyle(Theme.secondary)
        } else {
            AsyncButton(action: buy) { Text(selected.map { "\(isYearly ? "매년" : "매월") \($0.displayPrice)로 시작하기" } ?? "불러오는 중").frame(maxWidth: .infinity) }
                .buttonStyle(.vip).disabled(selected == nil || rewards.rewards?.storeAccountToken == nil).accessibilityIdentifier("buy-vip")
        }
    }

    private var small: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("구독은 App Store 계정으로 결제되고, 기간이 끝나기 24시간 전까지 해지하지 않으면 같은 값으로 자동으로 이어져요. App Store의 구독 관리에서 언제든 해지할 수 있어요.")
            HStack(spacing: 18) {
                AsyncButton("구매 복원", action: restore).accessibilityIdentifier("restore-vip")
                Link("이용약관", destination: Links.terms)
                Link("개인정보 처리방침", destination: Links.privacy)
            }
            .fontWeight(.semibold).foregroundStyle(Theme.secondary).frame(minHeight: 44)
        }
        .font(.caption).foregroundStyle(Theme.muted)
    }

    /// 서버는 산 사람과 쓰는 사람이 다르면 받지 않는다.
    private static let otherAccount = "이 구독은 다른 드림픽소 계정에서 산 것이에요. 그 계정으로 로그인해 주세요."

    private func buy() async {
        guard let selected, let account = rewards.rewards?.storeAccountToken else { return }
        message = nil
        do {
            switch try await store.buy(selected, for: account) {
            case .active: router.say("VIP가 시작됐어요. 마음껏 보세요.")
            case .waitingForApproval: message = "보호자의 승인을 기다리고 있어요. 승인되면 자동으로 시작돼요."
            case .cancelled: break
            }
        } catch let error as APIError where error.code == .validation {
            message = Self.otherAccount
        } catch {
            message = "결제를 마쳤는데 VIP가 켜지지 않았다면 잠시 뒤 ‘구매 복원’을 눌러 주세요. 다시 결제하지 않아도 돼요."
        }
    }

    private func restore() async {
        guard session.me != nil else { router.sheet = .signIn; return }
        message = nil
        do {
            message = try await store.restore() ? nil : "이 App Store 계정에는 이어 쓸 구독이 없어요."
        } catch let error as APIError where error.code == .validation {
            message = Self.otherAccount
        } catch {
            message = "구매 내역을 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요."
        }
    }
}
