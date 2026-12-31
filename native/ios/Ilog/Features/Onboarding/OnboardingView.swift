import SwiftUI

/// 첫 실행. 관람 연령은 꼭 고르고, 활동 기록과 알림은 고르지 않아도 쓸 수 있다.
struct OnboardingView: View {
    private enum Step: Int, CaseIterable { case audience, activity, alerts }

    @Environment(Preferences.self) private var preferences
    @Environment(AlertCenter.self) private var alerts
    @State private var step: Step = .audience
    @State private var audience: Audience?
    @State private var topics: Set<AlertTopic> = Set(AlertTopic.personal)

    var body: some View {
        ScrollView {
            VStack(spacing: 28) {
                Image("Logo").resizable().scaledToFit().frame(height: 74).accessibilityLabel("ilog").padding(.top, 34)
                Group {
                    switch step {
                    case .audience: AudienceStep(selection: $audience)
                    case .activity: ActivityStep()
                    case .alerts: AlertStep(topics: $topics, allowsPromotional: !(audience?.mayBeUnderFourteen ?? true))
                    }
                }
                .transition(.asymmetric(insertion: .move(edge: .trailing).combined(with: .opacity), removal: .opacity))
            }
            .padding(.horizontal, 22).padding(.bottom, 20).frame(maxWidth: 520).frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden).scrollBounceBehavior(.basedOnSize)
        .safeAreaInset(edge: .bottom) { footer }
        .background { backdrop }
        .animation(.snappy(duration: 0.35), value: step)
        .sensoryFeedback(.impact(weight: .light), trigger: step)
    }

    private var backdrop: some View {
        Theme.background
            .overlay(alignment: .top) {
                Image("Cinema").resizable().scaledToFill().frame(maxWidth: .infinity).frame(height: 420).clipped()
                    .overlay { LinearGradient(colors: [.black.opacity(0.35), Theme.background.opacity(0.75), Theme.background], startPoint: .top, endPoint: .bottom) }
            }
            .ignoresSafeArea().accessibilityHidden(true)
    }

    private var footer: some View {
        VStack(spacing: 14) {
            HStack(spacing: 7) {
                ForEach(Step.allCases, id: \.self) { Capsule().fill($0 == step ? Theme.brandBright : .white.opacity(0.25)).frame(width: $0 == step ? 24 : 7, height: 7) }
            }
            .accessibilityElement(children: .ignore).accessibilityLabel("\(Step.allCases.count)단계 중 \(step.rawValue + 1)단계")
            AsyncButton(action: accept) { Text(primaryTitle).frame(maxWidth: .infinity) }
                .buttonStyle(.primary).disabled(step == .audience && audience == nil).accessibilityIdentifier("onboarding-next")
            // 거절도 같은 화면에서 똑같이 쉽게 할 수 있어야 한다.
            Button("나중에 할게요", action: decline).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.secondary).frame(minHeight: 44)
                .opacity(step == .audience ? 0 : 1).disabled(step == .audience).accessibilityHidden(step == .audience).accessibilityIdentifier("onboarding-later")
        }
        .padding(.horizontal, 22).padding(.top, 14).frame(maxWidth: 520).frame(maxWidth: .infinity)
        .background { LinearGradient(colors: [Theme.background.opacity(0), Theme.background], startPoint: .top, endPoint: .init(x: 0.5, y: 0.25)).ignoresSafeArea() }
    }

    private var primaryTitle: String {
        switch step {
        case .audience: "다음"
        case .activity: "동의하고 계속"
        case .alerts: "알림 받기"
        }
    }

    private func accept() async {
        switch step {
        case .audience:
            guard let audience else { return }
            preferences.audience = audience
            // 만 14세 미만일 수 있으면 활동 기록을 권하지 않고 건너뛴다.
            step = audience.mayBeUnderFourteen ? .alerts : .activity
        case .activity:
            preferences.recordsActivity = true
            step = .alerts
        case .alerts:
            if await alerts.askPermission() { for topic in topics { alerts.set(topic, true) } }
            preferences.finishOnboarding()
        }
    }

    private func decline() {
        if step == .activity { step = .alerts } else { preferences.finishOnboarding() }
    }
}
