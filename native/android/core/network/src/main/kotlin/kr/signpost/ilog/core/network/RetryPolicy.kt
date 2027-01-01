package kr.signpost.ilog.core.network

import kotlin.math.pow
import kotlin.random.Random
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds

/** 읽기 요청만 다시 보낸다. 쓰기는 서버가 이미 처리했을 수 있어 자동으로 반복하지 않는다. */
data class RetryPolicy(
    val maxAttempts: Int = 3,
    val baseDelay: Duration = 400.milliseconds,
    /** 이보다 오래 기다리라고 하면 사용자에게 알리는 편이 낫다. */
    val maxDelay: Duration = 4.seconds,
) {
    /** 다시 보내기 전에 기다릴 시간. `null` 이면 다시 보내지 않는다. */
    fun delayAfter(error: ApiError, attempt: Int, method: HttpMethod, jitter: Double = Random.nextDouble(0.8, 1.2)): Duration? {
        if (method != HttpMethod.Get || attempt >= maxAttempts || !error.isTransient || error is ApiError.Offline) return null
        val fault = (error as? ApiError.Server)?.fault
        fault?.retryAfter?.let { wait -> return wait.takeIf { it <= maxDelay } }
        // 429 인데 기다릴 시간을 안 알려주면 재시도가 상황을 악화시킨다.
        if (fault?.status == 429) return null
        return (baseDelay * 2.0.pow(attempt - 1)).coerceAtMost(maxDelay) * jitter
    }
}
