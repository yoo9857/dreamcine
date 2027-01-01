package kr.signpost.ilog.core.network

import java.io.IOException
import java.io.InterruptedIOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import okhttp3.FormBody
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.coroutines.executeAsync

/** ilog REST API 로 나가는 유일한 통로. 화면과 저장소는 이 약속만 안다. */
interface Api {
    /** 로그인 상태로 보낸 요청이 401 을 받으면 흐른다. */
    val sessionExpirations: SharedFlow<Unit>

    /** @throws ApiError 유일하게 던지는 실패. 취소는 취소 그대로 흐른다. */
    suspend fun <T> send(endpoint: Endpoint<T>): T
}

/** 기기가 인터넷에 이어져 있는지. 같은 실패라도 끊긴 것과 서버 문제를 다르게 말해 준다. */
fun interface OnlineCheck {
    fun isOnline(): Boolean
}

fun interface ApiLog {
    fun report(line: String, isContractBroken: Boolean)
}

class HttpApi(
    origin: String,
    base: OkHttpClient,
    private val online: OnlineCheck,
    private val log: ApiLog,
    private val cookies: SessionCookies = SessionCookies(origin),
    private val retry: RetryPolicy = RetryPolicy(),
    private val io: CoroutineDispatcher = Dispatchers.IO,
) : Api {
    private val origin: HttpUrl = origin.toHttpUrl()
    private val originHeader = origin.trimEnd('/')
    private val client = base.newBuilder().callTimeout(60, TimeUnit.SECONDS).readTimeout(15, TimeUnit.SECONDS).cache(null).cookieJar(cookies.jar).build()

    private val expirations = MutableSharedFlow<Unit>(extraBufferCapacity = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)
    override val sessionExpirations = expirations.asSharedFlow()

    override suspend fun <T> send(endpoint: Endpoint<T>): T {
        val request = request(endpoint)
        var attempt = 1
        while (true) {
            try {
                return perform(request, endpoint)
            } catch (error: ApiError) {
                val wait = retry.delayAfter(error, attempt, endpoint.method)
                if (wait == null) {
                    report(error, request)
                    throw error
                }
                attempt += 1
                delay(wait)
            }
        }
    }

    private suspend fun <T> perform(request: Request, endpoint: Endpoint<T>): T = withContext(io) {
        try {
            client.newCall(request).executeAsync().use { response ->
                val text = response.body.string()
                if (!response.isSuccessful) {
                    val fault = fault(text, response)
                    val wasSignedIn = cookies.isCurrent(response.networkResponse?.request?.header("Cookie"))
                    // 비밀번호를 틀린 것은 로그인이 끊긴 것이 아니다.
                    if (fault.status == 401 && fault.code != ErrorCode.AuthInvalidCredentials && wasSignedIn) expirations.tryEmit(Unit)
                    throw ApiError.Server(fault)
                }
                @Suppress("UNCHECKED_CAST")
                endpoint.response?.let { json.decodeFromString(it, text) } ?: Unit as T
            }
        } catch (error: CancellationException) {
            throw error
        } catch (error: SerializationException) {
            throw ApiError.Contract(error.message.orEmpty().lineSequence().first(), error)
        } catch (error: IOException) {
            throw translate(error)
        }
    }

    private fun translate(error: IOException): ApiError = when {
        !online.isOnline() -> ApiError.Offline(error)
        error is SocketTimeoutException || error is InterruptedIOException -> ApiError.TimedOut(error)
        error is UnknownHostException -> ApiError.Offline(error)
        else -> ApiError.Transport(error)
    }

    private fun request(endpoint: Endpoint<*>): Request {
        val url = origin.newBuilder().addPathSegment("api")
        endpoint.path.forEach(url::addPathSegment)
        endpoint.query.forEach { (name, value) -> url.addQueryParameter(name, value) }
        val builder = Request.Builder().url(url.build()).header("Accept", JSON_TYPE)
        if (endpoint.method != HttpMethod.Get) {
            // 서버는 상태를 바꾸는 요청에 자기 Origin 을 요구한다. (07_AUTH_SECURITY §7)
            builder.header("Origin", originHeader)
        }
        endpoint.headers.forEach { (name, value) -> builder.header(name, value) }
        val form = endpoint.form?.let { fields -> FormBody.Builder().apply { fields.forEach { (name, value) -> add(name, value) } }.build() }
        val body: RequestBody? = form ?: endpoint.body?.toString()?.toRequestBody(JSON_TYPE.toMediaType())
        // OkHttp 는 POST, PUT, PATCH 에 본문을 꼭 요구한다.
        val sent = body ?: if (endpoint.method in needsBody) ByteArray(0).toRequestBody() else null
        return builder.method(endpoint.method.wire, sent).build()
    }

    private fun report(error: ApiError, request: Request) {
        val where = "${request.method} ${request.url.encodedPath}"
        when (error) {
            is ApiError.Server -> log.report("$where → ${error.fault.status} ${error.fault.rawCode} req=${error.fault.requestId ?: "-"}", false)
            is ApiError.Contract -> log.report("응답 형식이 계약과 다름: $where ${error.detail}", true)
            else -> log.report("$where ${error.javaClass.simpleName}", false)
        }
    }

    @Serializable
    private data class FaultBody(val error: Detail) {
        @Serializable
        data class Detail(val code: String, val message: String, val fields: Map<String, String>? = null, val requestId: String? = null)
    }

    companion object {
        private const val JSON_TYPE = "application/json"
        private val needsBody = setOf(HttpMethod.Post, HttpMethod.Put, HttpMethod.Patch)

        /** 서버에 칸이 늘어도 옛 앱은 그대로 동작한다. */
        val json = Json {
            ignoreUnknownKeys = true
            explicitNulls = false
        }

        internal fun fault(text: String, response: Response): ServerFault {
            val retryAfter = response.header("Retry-After")?.toDoubleOrNull()?.seconds
            val detail = runCatching { json.decodeFromString<FaultBody>(text).error }.getOrNull()
            if (detail != null) return ServerFault(response.code, detail.code, detail.message, detail.fields.orEmpty(), detail.requestId, retryAfter)
            // 프록시나 Auth.js 는 우리 오류 형식을 쓰지 않는다.
            val message = when (response.code) {
                401 -> "로그인이 필요합니다."
                404 -> "요청한 항목을 찾을 수 없습니다."
                429 -> "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
                in 500..599 -> "서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요."
                else -> "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요."
            }
            return ServerFault(response.code, "HTTP_${response.code}", message, retryAfter = retryAfter)
        }
    }
}
