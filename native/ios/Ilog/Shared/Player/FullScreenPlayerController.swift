import AVKit

/// 보던 재생기를 그대로 화면 가득 연다. 가로 작품이라 기기를 돌리지 않아도 가로로 열린다.
/// 방향은 화면(ViewController)이 정하는 것이 iOS 의 규칙이라 SwiftUI 의 fullScreenCover 로는 할 수 없다.
final class FullScreenPlayerController: UIViewController {
    private let player: AVPlayer

    static func present(_ player: AVPlayer) {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first { $0.activationState == .foregroundActive }
        var top = scene?.keyWindow?.rootViewController
        while let next = top?.presentedViewController { top = next }
        let controller = FullScreenPlayerController(player: player)
        controller.modalPresentationStyle = .fullScreen
        controller.modalTransitionStyle = .crossDissolve
        top?.present(controller, animated: true)
    }

    private init(player: AVPlayer) {
        self.player = player
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable) required init?(coder: NSCoder) { fatalError("스토리보드를 쓰지 않는다") }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { UIDevice.current.userInterfaceIdiom == .phone ? .landscape : .all }
    override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation { .landscapeRight }
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let surface = AVPlayerViewController()
        surface.player = player
        surface.allowsPictureInPicturePlayback = false
        addChild(surface)
        surface.view.frame = view.bounds
        surface.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(surface.view)
        surface.didMove(toParent: self)
        addCloseButton()
    }

    /// 가로로 연 것은 우리이므로 닫을 때 세로로 돌려놓는다. 그 뒤로는 다시 기기 방향을 따른다.
    private func close() {
        let scene = view.window?.windowScene
        dismiss(animated: true) {
            guard UIDevice.current.userInterfaceIdiom == .phone, !UIDevice.current.orientation.isLandscape else { return }
            scene?.requestGeometryUpdate(.iOS(interfaceOrientations: .portrait)) { _ in Log.player.notice("화면 방향을 되돌리지 못함") }
        }
    }

    private func addCloseButton() {
        var style = UIButton.Configuration.filled()
        style.image = UIImage(systemName: "xmark")
        style.baseBackgroundColor = .black.withAlphaComponent(0.5)
        style.baseForegroundColor = .white
        style.cornerStyle = .capsule
        let button = UIButton(configuration: style, primaryAction: UIAction { [weak self] _ in self?.close() })
        button.accessibilityLabel = "전체 화면 닫기"
        button.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(button)
        NSLayoutConstraint.activate([
            button.widthAnchor.constraint(equalToConstant: 44), button.heightAnchor.constraint(equalToConstant: 44),
            button.centerXAnchor.constraint(equalTo: view.centerXAnchor), button.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 12),
        ])
    }
}
