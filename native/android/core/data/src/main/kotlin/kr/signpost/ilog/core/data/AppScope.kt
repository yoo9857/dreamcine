package kr.signpost.ilog.core.data

import android.util.Log
import javax.inject.Qualifier

/** 화면보다 오래 사는 일(저장, 마지막 시청 위치 보내기)의 범위. */
@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class AppScope

/** 화면 이름, 사람, 본문은 남기지 않는다. 무엇이 어디서 실패했는지만 남긴다. */
object Trace {
    fun note(tag: String, line: String) {
        Log.i("ilog.$tag", line)
    }

    fun fault(tag: String, line: String, error: Throwable? = null) {
        Log.e("ilog.$tag", line, error)
    }
}
