import Foundation
import Testing
@testable import Ilog

struct EndpointTests {
    private let origin = URL(string: "https://dreamfixo.com")!

    @Test func pathSegmentsCannotEscape() throws {
        let url = try #require(try Endpoint.tag("a/b 호러", cursor: "c+d").request(origin: origin).url)
        #expect(url.absoluteString.hasPrefix("https://dreamfixo.com/api/tags/a%2Fb%20"))
        #expect(url.path(percentEncoded: true).split(separator: "/").count == 4)
    }

    @Test func passwordsSurviveFormEncoding() {
        #expect(Endpoint<NoContent>.formEncode(["password": "a+b&c=d é"]) == "password=a%2Bb%26c%3Dd%20%C3%A9")
    }

    @Test func writesCarryOriginAndReadsDoNot() throws {
        #expect(try Endpoint.like("e", on: true).request(origin: origin).value(forHTTPHeaderField: "Origin") == "https://dreamfixo.com")
        #expect(try Endpoint.me.request(origin: origin).value(forHTTPHeaderField: "Origin") == nil)
    }

    @Test func clearingBioSendsNull() throws {
        let body = try #require(try Endpoint.updateProfile(displayName: "이름", bio: nil).request(origin: origin).httpBody)
        #expect(String(decoding: body, as: UTF8.self).contains(#""bio":null"#))
    }
}
