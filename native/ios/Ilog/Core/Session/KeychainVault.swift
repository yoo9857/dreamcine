import Foundation
import Security

/// 세션을 Keychain 에만 둔다. 이 기기 밖(백업, 다른 기기)으로 나가지 않는다.
struct KeychainVault: SessionVault {
    private let service: String
    private let installedKey = "ilog.installed"

    init(service: String = "kr.signpost.ilog.session") {
        self.service = service
        // Keychain 은 앱을 지워도 남는다. 다시 설치했을 때 예전 계정이 살아나지 않게 한다.
        if !UserDefaults.standard.bool(forKey: installedKey) {
            clear()
            UserDefaults.standard.set(true, forKey: installedKey)
        }
    }

    private var query: [CFString: Any] {
        [kSecClass: kSecClassGenericPassword, kSecAttrService: service, kSecAttrAccount: "current"]
    }

    func load() -> StoredSession? {
        var result: CFTypeRef?
        let request = query.merging([kSecReturnData: true, kSecMatchLimit: kSecMatchLimitOne]) { $1 }
        guard SecItemCopyMatching(request as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return nil }
        return try? JSONDecoder().decode(StoredSession.self, from: data)
    }

    func save(_ session: StoredSession) {
        guard let data = try? JSONEncoder().encode(session) else { return }
        let attributes: [CFString: Any] = [kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        var status = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
        if status == errSecItemNotFound {
            status = SecItemAdd(query.merging(attributes) { $1 } as CFDictionary, nil)
        }
        if status != errSecSuccess { Log.session.error("Keychain 저장 실패 \(status)") }
    }

    func clear() {
        SecItemDelete(query as CFDictionary)
    }
}
