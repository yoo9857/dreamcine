import UIKit
import WebKit

@MainActor
final class MemberPageCoordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
    private let address: URL
    private let model: MemberPageModel
    private var observations: [NSKeyValueObservation] = []

    init(address: URL, model: MemberPageModel) {
        self.address = address
        self.model = model
    }

    func observe(_ webView: WKWebView) {
        observations = [
            webView.observe(\.estimatedProgress) { [weak model] view, _ in MainActor.assumeIsolated { model?.update(view) } },
            webView.observe(\.canGoBack) { [weak model] view, _ in MainActor.assumeIsolated { model?.update(view) } },
            webView.observe(\.isLoading) { [weak model] view, _ in MainActor.assumeIsolated { model?.update(view) } },
            webView.observe(\.url) { [weak self] view, _ in MainActor.assumeIsolated { self?.checkAccess(view.url) } },
        ]
    }

    private func checkAccess(_ url: URL?) {
        guard let url, url.host() == address.host() else { return }
        if url.path() == "/" || url.path().hasPrefix("/login") { model.turnedAway() }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url, action.targetFrame?.isMainFrame ?? true else { return .allow }
        if url.host() == address.host() || url.scheme == "about" || url.scheme == "blob" { return .allow }
        if ["https", "mailto"].contains(url.scheme) { await UIApplication.shared.open(url) }
        return .cancel
    }

    /// 새 창으로 열리는 링크. ilog 안이면 같은 화면에서 연다.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if url.host() == address.host() { webView.load(action.request) } else if url.scheme == "https" { UIApplication.shared.open(url) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { model.loaded() }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) { model.failed(error) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) { model.failed(error) }
    /// 메모리가 부족하면 시스템이 웹 화면을 끝낸다. 빈 화면으로 두지 않고 다시 연다.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    // 삭제 확인 같은 웹의 대화상자는 앱이 대신 띄우지 않으면 그냥 취소된다.

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
        _ = await ask(message, on: webView, canCancel: false)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await ask(message, on: webView, canCancel: true)
    }

    private func ask(_ message: String, on webView: WKWebView, canCancel: Bool) async -> Bool {
        var presenter = webView.window?.rootViewController
        while let next = presenter?.presentedViewController { presenter = next }
        guard let presenter else { return false }
        return await withCheckedContinuation { continuation in
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            if canCancel { alert.addAction(UIAlertAction(title: "취소", style: .cancel) { _ in continuation.resume(returning: false) }) }
            alert.addAction(UIAlertAction(title: "확인", style: .default) { _ in continuation.resume(returning: true) })
            presenter.present(alert, animated: true)
        }
    }
}
