import SwiftUI

struct BlockedView: View {
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router

    var body: some View {
        List(engagement.blocked.sorted(), id: \.self) { handle in
            HStack {
                Text("@\(handle)")
                Spacer()
                AsyncButton("차단 해제") {
                    do { try await engagement.setBlocked(handle, false) } catch { router.say(error) }
                }
                .buttonStyle(.quiet)
            }
            .listRowBackground(Theme.elevated)
        }
        .scrollContentBackground(.hidden).background(Theme.background)
        .overlay { if engagement.blocked.isEmpty { PromptView(symbol: "hand.raised.fill", title: "차단한 사람이 없어요", message: "이 기기에서 차단한 사람만 보여요.") } }
        .navigationTitle("차단한 사람")
    }
}
