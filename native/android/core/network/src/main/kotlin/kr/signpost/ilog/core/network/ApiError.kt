package kr.signpost.ilog.core.network

import kotlin.time.Duration

/** 서버가 `{ "error": { code, message, fields, requestId } }` 로 돌려준 실패. */
data class ServerFault(
    val status: Int,
    /** 받은 그대로의 코드. 기록에만 쓴다. */
    val rawCode: String,
    val message: String,
    val fields: Map<String, String> = emptyMap(),
    val requestId: String? = null,
    val retryAfter: Duration? = null,
) {
    val code get() = ErrorCode.of(rawCode)
}

/**
 * 네트워크 계층이 밖으로 내보내는 유일한 오류. 화면은 `IOException` 을 알 필요가 없다.
 * 취소는 실패가 아니므로 여기 넣지 않고 `CancellationException` 으로 그대로 흘린다.
 */
sealed class ApiError(message: String, cause: Throwable? = null) : Exception(message, cause) {
    class Offline(cause: Throwable? = null) : ApiError("인터넷에 연결되어 있지 않아요. 연결을 확인하고 다시 시도해 주세요.", cause)

    class TimedOut(cause: Throwable? = null) : ApiError("응답이 늦어지고 있어요. 잠시 후 다시 시도해 주세요.", cause)

    class Transport(cause: Throwable? = null) : ApiError("서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.", cause)

    class Server(val fault: ServerFault) : ApiError(fault.message)

    /** 받은 내용이 약속과 다르다. 다시 청해도 나아지지 않는다. */
    class Contract(val detail: String, cause: Throwable? = null) : ApiError("정보를 읽지 못했어요. 앱을 최신 버전으로 업데이트해 주세요.", cause)

    /** 무엇이 잘못됐고 다음에 무엇을 하면 되는지 말한다. (08_UIUX_SPEC §10) */
    val userMessage: String get() = message.orEmpty()

    val code: ErrorCode? get() = (this as? Server)?.fault?.code

    /** 같은 요청을 다시 보내면 나아질 수 있는가. */
    val isTransient: Boolean
        get() = when (this) {
            is Offline, is TimedOut, is Transport -> true
            is Server -> fault.status == 429 || fault.status >= 500
            is Contract -> false
        }

    val isSessionInvalid: Boolean get() = this is Server && fault.status == 401
}
