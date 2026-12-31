import SwiftUI

struct FollowButton: View {
    let handle: String
    @Environment(SessionStore.self) private var session
    @Environment(EngagementStore.self) private var engagement
    @Environment(Router.self) private var router

    var body: some View {
        if session.me?.handle != handle {
            let isOn = engagement.isFollowing(handle)
            Button(isOn ? "팔로잉" : "팔로우") {
                Task { await MemberGate(session: session, router: router) { try await engagement.toggleFollow(handle) } }
            }
            .buttonStyle(.chip(isSelected: !isOn))
            .sensoryFeedback(.success, trigger: isOn) { _, now in now }
        }
    }
}
