import Foundation
import Network
import Observation

/// 연결이 돌아오면 실패했던 화면이 스스로 다시 시도하게 해 준다.
@MainActor @Observable
final class Connectivity {
    private(set) var isOnline = true
    /// 사용자가 iOS 에서 저데이터 모드를 켰다.
    private(set) var isConstrained = false
    private(set) var isExpensive = false

    /// 누르지 않은 영상까지 미리 받아도 되는가.
    var allowsPreloading: Bool {
        isOnline && !isConstrained && !(isExpensive && UserDefaults.standard.bool(forKey: PlayerModel.dataSaverKey))
    }

    private let monitor = NWPathMonitor()

    init() {
        monitor.pathUpdateHandler = { [weak self] path in
            let online = path.status == .satisfied
            let (constrained, expensive) = (path.isConstrained, path.isExpensive)
            Task { @MainActor in
                guard let self else { return }
                if self.isOnline != online { self.isOnline = online }
                if self.isConstrained != constrained { self.isConstrained = constrained }
                if self.isExpensive != expensive { self.isExpensive = expensive }
            }
        }
        monitor.start(queue: .global(qos: .utility))
    }
}
