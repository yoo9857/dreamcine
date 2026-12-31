import SwiftUI
import WebKit

@MainActor @Observable
final class MemberPageModel {
    private(set) var isLoading = true
    private(set) var progress = 0.0
    private(set) var canGoBack = false
    private(set) var hasContent = false
    private(set) var failure: APIError?
    private(set) var wasTurnedAway = false
    @ObservationIgnored fileprivate weak var webView: WKWebView?
    @ObservationIgnored fileprivate var address: URL?

    func goBack() { webView?.goBack() }

    func update(_ view: WKWebView) { (isLoading, progress, canGoBack) = (view.isLoading, view.estimatedProgress, view.canGoBack) }
    func loaded() { hasContent = true; failure = nil }
    func turnedAway() { wasTurnedAway = true }

    /// 다른 주소로 넘어가며 취소된 것은 실패가 아니다.
    func failed(_ error: any Error) {
        let code = (error as NSError).code
        guard code != NSURLErrorCancelled, code != 102 else { return }
        failure = APIError.from(URLError(URLError.Code(rawValue: code)))
    }

    func reload() {
        failure = nil
        guard let webView else { return }
        if webView.url == nil, let address { webView.load(URLRequest(url: address)) } else { webView.reload() }
    }
}

/// 로그인 쿠키는 이 웹 화면의 메모리에만 두고, ilog 밖의 주소는 브라우저로 내보낸다.
struct MemberPage: UIViewRepresentable {
    let address: URL
    let cookie: HTTPCookie
    let model: MemberPageModel

    func makeCoordinator() -> MemberPageCoordinator { MemberPageCoordinator(address: address, model: model) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.allowsInlineMediaPlayback = true
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = UIColor(Theme.background)
        model.webView = webView
        model.address = address
        context.coordinator.observe(webView)
        Task {
            await configuration.websiteDataStore.httpCookieStore.setCookie(cookie)
            webView.load(URLRequest(url: address))
        }
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}
}
