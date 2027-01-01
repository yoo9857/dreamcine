import Foundation

/// 회원 화면 테스트가 보는 작은 세계. 그림과 영상 주소만 운영의 공개 파일을 쓴다.
enum MemberWorld {
    static let kim = #"{"handle":"kimdirector","displayName":"김감독","avatarUrl":"https://dreamfixo.com/thumbs/avatars/cmtb8cb4q0006mp01e87yaupv/15daf5a3-7acd-4894-b2bd-b987af123344.webp","tier":"GOLD","isVerified":true}"#
    static let me = #"{"id":"u1","handle":"tester","email":"tester@ilog.test","displayName":"테스터","bio":"짧은 영화를 좋아해요.","avatarUrl":null,"hasPassword":true,"role":"CREATOR","status":"ACTIVE","emailVerified":"2026-01-01T00:00:00.000Z","createdAt":"2026-01-01T00:00:00.000Z"}"#
    /// 방금 가입한 시청자. 아직 아무것도 올리지 않았다.
    private static let newcomer = me.replacingOccurrences(of: "테스터", with: "새내기").replacingOccurrences(of: "CREATOR", with: "VIEWER").replacingOccurrences(of: "\"tester\"", with: "\"jane_doe2\"")
    private static let asset = "cmuxvjmqq0001om01airayvz6"
    private static let thumb = "https://dreamfixo.com/thumbs/\(asset)/thumb.jpg"

    private static func feedItem(_ index: Int) -> String {
        #"{"episodeId":"e\#(index)","title":"작품 \#(index)","thumbUrl":"\#(thumb)","durationSec":30,"ageRating":"ALL","viewCount":"12034","likeCount":\#(index),"publishedAt":"2026-12-30T00:00:00.000Z","series":{"id":"s1","title":"시리즈","slug":"s","workType":"FILM"},"aspectRatio":1.7777,"creator":\#(kim),"isLiked":\#(index == 1)}"#
    }
    private static func episode(_ index: Int) -> String {
        #"{"id":"e\#(index)","seriesId":"s1","seasonId":null,"assetId":"a","number":\#(index),"title":"작품 \#(index)","description":"테스트 설명","status":"PUBLISHED","ageRating":"ALL","aiDisclosure":"테스트","publishAt":null,"publishedAt":"2026-12-30T00:00:00.000Z","viewCount":"12034","likeCount":1,"commentCount":2,"createdAt":"2026-12-30T00:00:00.000Z","updatedAt":"2026-12-30T00:00:00.000Z"}"#
    }
    private static let series = #"{"id":"s1","ownerId":"u9","slug":"s","title":"시리즈","synopsis":"소개","workType":"SERIES","ageRating":"ALL","isCompleted":false,"commentsOff":false,"episodeCount":3,"totalViews":"99","aspectRatio":1.7777,"createdAt":"2026-12-30T00:00:00.000Z","updatedAt":"2026-12-30T00:00:00.000Z"}"#

    private static var now: String { Date.now.formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true)) }
    private static func comment(_ id: String, _ text: String, by user: String) -> String {
        #"{"id":"\#(id)","episodeId":"e1","body":"\#(text)","parentId":null,"createdAt":"\#(now)","updatedAt":"\#(now)","deleted":false,"user":\#(user),"replies":[]}"#
    }
    private static func notification(_ id: String, _ type: String, _ payload: String, read: Bool) -> String {
        #"{"id":"\#(id)","userId":"u1","type":"\#(type)","payload":{"type":"\#(type)"\#(payload)},"readAt":\#(read ? #""2026-12-30T00:00:00.000Z""# : "null"),"createdAt":"2026-12-30T00:00:00.000Z"}"#
    }
    private static func message(_ id: String, _ text: String, _ minute: Int, mine: Bool) -> String {
        #"{"id":"\#(id)","conversationId":"c1","senderId":"\#(mine ? "u1" : "u9")","body":"\#(text)","createdAt":"2026-12-30T09:\#(String(format: "%02d", minute)):00.000Z","mine":\#(mine)}"#
    }
    private static let conversation = #""id":"c1","other":\#(kim),"startedByMe":true,"lastMessageAt":"2026-12-30T09:02:00.000Z","lastMessagePreview":"고마워요. 다음 작품도 기대해 주세요.","lastMessageMine":false,"unread":1"#
    private static func page(_ items: [String]) -> String { #"{"items":[\#(items.joined(separator: ","))],"nextCursor":null}"# }

    static func respond(_ request: MockServer.Request) -> (status: Int, json: String, headers: [String: String]) {
        let path = request.path.replacingOccurrences(of: "/api/", with: "")
        switch (request.method, path) {
        case (_, "/studio"): return (200, "<html><body style='background:#0b0b10;color:#fff;font:28px -apple-system;padding:40px'><h1>웹 스튜디오</h1><p>로그인된 작업 공간</p></body></html>", [:])
        case (_, "/upload"): return (200, "<html><body style='background:#0b0b10;color:#fff;font:28px -apple-system;padding:40px'><h1>영상 올리기 화면</h1></body></html>", [:])
        case (_, "/account/tier"): return (200, "<html><body style='background:#0b0b10;color:#fff;font:28px -apple-system;padding:40px'><h1>내 등급 화면</h1></body></html>", [:])
        case (_, "auth/social"): return (200, #"{"providers":["apple"]}"#, [:])
        case (_, "auth/apple"):
            if request.body.contains("\"handle\":\"admin\"") { return (409, #"{"error":{"code":"E_USER_HANDLE_TAKEN","message":"이미 사용 중이거나 사용할 수 없는 아이디입니다.","fields":null,"requestId":"r"}}"#, [:]) }
            return request.body.contains("\"profile\"") ? (200, #"{"status":"SIGNED_IN"}"#, ["Set-Cookie": "authjs.session-token=mock; Path=/; HttpOnly"]) : (200, #"{"status":"PROFILE_REQUIRED","email":"new@ilog.test"}"#, [:])
        case (_, "auth/handle"): return (200, request.query == "wanted=jane_doe" ? #"{"handle":"jane_doe2","available":false}"# : #"{"handle":"free_name","available":true}"#, [:])
        case (_, "auth/signup"): return (201, #"{"id":"u2","handle":"jane_doe2","email":"new@ilog.test","emailVerified":null,"verificationEmailSent":true}"#, [:])
        case (_, "auth/csrf"): return (200, #"{"csrfToken":"t"}"#, [:])
        case (_, "auth/callback/credentials"):
            if request.body.contains("password=newcomer-password") { return (200, #"{"url":"http://127.0.0.1/"}"#, ["Set-Cookie": "authjs.session-token=newcomer; Path=/; HttpOnly"]) }
            let isRight = request.body.contains("password=correct-password")
            return (200, #"{"url":"http://127.0.0.1/\#(isRight ? "" : "login?error=CredentialsSignin")"}"#, isRight ? ["Set-Cookie": "authjs.session-token=mock; Path=/; HttpOnly"] : [:])
        // 포인트 제도를 켜지 않은 서버. 켠 서버는 `RewardsWorld`.
        case (_, "rewards"): return (404, #"{"error":{"code":"E_NOT_FOUND","message":"없음","fields":null,"requestId":"r"}}"#, [:])
        case ("GET", "me"): return (200, request.cookie.contains("newcomer") ? newcomer : me, [:])
        case (_, "messages/unread"): return (200, #"{"count":1}"#, [:])
        case ("GET", "feed"), (_, "tags/action/episodes"): return (200, page((1...6).map(feedItem)), [:])
        case (_, "tags/trending"): return (200, page([#"{"name":"action","useCount":3}"#]), [:])
        case ("GET", "series/s1"): return (200, #"{"series":\#(series),"episodes":[\#((1...3).map(episode).joined(separator: ","))]}"#, [:])
        case ("GET", _) where path.hasSuffix("/playback"):
            return (200, #"{"episodeId":"e1","masterUrl":"https://dreamfixo.com/hls/\#(asset)/master.m3u8","durationSec":30,"startAtSec":7,"renditions":[{"name":"720p","width":1280,"height":720}],"subtitles":[]}"#, [:])
        case ("GET", _) where path.hasSuffix("/comments"):
            return (200, page([comment("m1", "마지막 장면이 오래 남아요.", by: kim), comment("m2", "내가 쓴 댓글", by: #"{"handle":"tester","displayName":"테스터","avatarUrl":null,"tier":"BRONZE","isVerified":false}"#)]), [:])
        case ("POST", _) where path.hasSuffix("/comments"): return (201, comment("m3", "새 댓글이에요", by: kim), [:])
        case ("GET", _) where path.hasPrefix("episodes/"): return (200, episode(Int(path.suffix(1)) ?? 1), [:])
        case ("GET", "notifications"):
            return (200, page([notification("n1", "NEW_EPISODE", #","seriesId":"s1","episodeId":"e1""#, read: false), notification("n2", "NEW_FOLLOWER", #","actorId":"u9""#, read: false),
                               notification("n3", "MODERATION", #","targetType":"EPISODE","targetId":"e1","action":"WARN_USER","reason":"저작권 확인 필요""#, read: true)]), [:])
        case ("GET", "conversations"): return (200, page(["{\(conversation)}"]), [:])
        case ("GET", "conversations/c1"): return (200, "{\(conversation),\"otherId\":\"u9\",\"canSend\":true,\"denial\":null}", [:])
        case ("GET", "conversations/c1/messages"):
            if request.query.contains("after=") { return (200, page([]), [:]) }
            return (200, page([message("x3", "고마워요. 다음 작품도 기대해 주세요.", 2, mine: false), message("x2", "조명을 어떻게 만드셨는지 궁금해요.", 1, mine: true), message("x1", "작품 정말 잘 봤어요!", 0, mine: true)]), [:])
        case ("POST", "conversations/c1/messages"): return (201, message("x4", "새 메시지", 5, mine: true), [:])
        case (_, "account/messaging"): return (200, #"{"dmPolicy":"FOLLOWERS"}"#, [:])
        case ("GET", "search"): return (200, page([#"{"type":"user","handle":"tester","displayName":"테스터","avatarUrl":null,"followerCount":128}"#]), [:])
        default: return (200, "{}", [:])
        }
    }
}
