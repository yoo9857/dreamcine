import Foundation
import SwiftUI

extension APIClient {
    /// 주입을 빠뜨렸을 때만 쓰인다. 모든 요청이 실패하므로 바로 드러난다.
    static let unconfigured = APIClient(origin: URL(filePath: "/"))
}

extension EnvironmentValues {
    @Entry var api: APIClient = .unconfigured
}
