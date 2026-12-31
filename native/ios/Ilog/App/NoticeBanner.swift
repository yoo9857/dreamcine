import SwiftUI

struct NoticeBanner: View {
    @Environment(Router.self) private var router

    var body: some View {
        Group {
            if let notice = router.notice {
                Label(notice.text, systemImage: notice.isError ? "exclamationmark.circle.fill" : "checkmark.circle.fill")
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(Theme.text)
                    .padding(.horizontal, 18).padding(.vertical, 14)
                    .background(Theme.overlay, in: .rect(cornerRadius: Theme.Radius.large))
                    .shadow(color: .black.opacity(0.4), radius: 16, y: 6)
                    .padding(.horizontal, 24)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .onTapGesture { router.dismissNotice(notice.id) }
                    .sensoryFeedback(notice.isError ? .error : .success, trigger: notice.id, condition: { _, _ in true })
                    .task(id: notice.id) {
                        AccessibilityNotification.Announcement(notice.text).post()
                        try? await Task.sleep(for: .seconds(3.5))
                        if !Task.isCancelled { router.dismissNotice(notice.id) }
                    }
            }
        }
        .animation(.snappy, value: router.notice)
    }
}
