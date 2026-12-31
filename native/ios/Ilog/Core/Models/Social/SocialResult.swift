import Foundation

/// 좋아요, 팔로우, 차단이 함께 쓰는 응답. 요청한 동작에 해당하는 값만 온다.
struct SocialResult: Decodable, Sendable {
    let followerCount: Int?
    let likeCount: Int?
    let liked: Bool?
    let blocked: Bool?
}
