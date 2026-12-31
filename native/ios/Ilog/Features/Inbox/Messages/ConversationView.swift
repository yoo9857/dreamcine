import SwiftUI

struct ConversationView: View {
    let id: String
    let other: PublicUser
    @Environment(\.api) private var api
    @Environment(\.dismiss) private var dismiss
    @Environment(InboxStore.self) private var inbox
    @Environment(Router.self) private var router
    @State private var model: ConversationModel?
    @State private var confirmsBlock = false

    var body: some View {
        Group {
            if let model {
                switch model.phase {
                case .loading: ProgressView().controlSize(.large).frame(maxWidth: .infinity, maxHeight: .infinity)
                case .failed(let error): FailureView(error: error) { await model.load() }
                case .loaded: thread(model)
                }
            } else {
                Color.clear
            }
        }
        .navigationTitle(other.displayName).toolbarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .tabBar)
        .toolbar {
            Menu("더보기", systemImage: "ellipsis") {
                Button("채널 보기", systemImage: "person.crop.circle") { router.open(.creator(other)) }
                if let detail = model?.detail { Button("신고", systemImage: "flag") { router.sheet = .report(.user(id: detail.otherId)) } }
                Button("차단", systemImage: "hand.raised", role: .destructive) { confirmsBlock = true }
            }
        }
        .blockConfirmation(other, isPresented: $confirmsBlock) { dismiss() }
        .task {
            let model = model ?? ConversationModel(id: id, api: api)
            self.model = model
            await model.load()
            await inbox.refresh()
            await model.poll()
        }
    }

    private func thread(_ model: ConversationModel) -> some View {
        ScrollView {
            LazyVStack(spacing: 6) {
                if model.isLoadingOlder { ProgressView().padding() }
                ForEach(Array(model.messages.enumerated()), id: \.element.id) { index, message in
                    let previous = index > 0 ? model.messages[index - 1] : nil
                    if previous.map({ !Calendar.current.isDate($0.createdAt, inSameDayAs: message.createdAt) }) ?? true {
                        Text(message.createdAt.formatted(.dateTime.year().month().day().weekday().locale(.korean))).font(.caption).foregroundStyle(Theme.muted).padding(.vertical, 12)
                    }
                    MessageBubble(message: message, startsGroup: previous?.mine != message.mine)
                        .task { if index == 0 { await model.loadOlder() } }
                }
            }
            .padding(Theme.gutter)
        }
        .defaultScrollAnchor(.bottom)
        .scrollDismissesKeyboard(.interactively)
        .animation(.snappy, value: model.messages.count)
        .safeAreaInset(edge: .bottom) {
            if let reason = model.detail?.closedReason {
                Text(reason).font(.footnote).foregroundStyle(Theme.secondary).padding().frame(maxWidth: .infinity).bottomBar()
            } else {
                MessageComposer { try await model.send($0) }
            }
        }
    }
}

private struct MessageBubble: View {
    let message: DirectMessage
    let startsGroup: Bool

    var body: some View {
        HStack(alignment: .bottom, spacing: 8) {
            if message.mine { Spacer(minLength: 56); time }
            Text(message.body).foregroundStyle(message.mine ? .white : Theme.text).textSelection(.enabled)
                .padding(.horizontal, 15).padding(.vertical, 10)
                .background(message.mine ? Theme.brand : Theme.overlay, in: .rect(cornerRadius: 20))
            if !message.mine { time; Spacer(minLength: 56) }
        }
        .padding(.top, startsGroup ? 10 : 0)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(message.mine ? "나" : "상대"): \(message.body)")
    }

    private var time: some View {
        Text(message.createdAt.formatted(.dateTime.hour().minute().locale(.korean))).font(.caption2).foregroundStyle(Theme.muted)
    }
}
