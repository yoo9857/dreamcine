import Foundation
import Testing
@testable import Ilog

struct DownloadTests {
    @Test func rememberedPlaceSurvivesAnAppUpdate() {
        let old = URL(filePath: "/var/mobile/Containers/Data/Application/AAA/", directoryHint: .isDirectory)
        #expect(DownloadedEpisode.path(of: old.appending(path: "Library/Assets/a.movpkg"), home: old) == "Library/Assets/a.movpkg")
        #expect(DownloadedEpisode.path(of: URL(filePath: "/private/var/mobile/Containers/Data/Application/AAA/Library/a.movpkg"), home: old) == "Library/a.movpkg")
        #expect(DownloadedEpisode.path(of: URL(filePath: "/tmp/a.movpkg"), home: old) == nil)
    }
}
