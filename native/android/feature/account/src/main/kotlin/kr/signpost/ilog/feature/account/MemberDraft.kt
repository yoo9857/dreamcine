package kr.signpost.ilog.feature.account

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlin.random.Random
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.delay
import kr.signpost.ilog.core.model.BirthDate
import kr.signpost.ilog.core.model.FreeHandle
import kr.signpost.ilog.core.model.HandleSuggestion
import kr.signpost.ilog.core.model.MemberProfile
import kr.signpost.ilog.core.network.AccountEndpoints
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.ErrorCode

/** 이메일 가입과 Google 가입이 함께 쓰는 입력과 규칙. iPhone 앱의 `MemberDraft` 와 같다. */
@Stable
class MemberDraft(private val api: Api) {
    val displayName = TextFieldState()
    val birthDate = TextFieldState()

    /** 사람이 직접 고치는 아이디. `null` 이면 이름에서 만든 것을 쓴다. */
    var ownHandle by mutableStateOf<TextFieldState?>(null)
        private set
    var acceptsTerms by mutableStateOf(false)
    var acceptsMarketing by mutableStateOf(false)
    private var lookup by mutableStateOf<Pair<String, FreeHandle>?>(null)

    fun editHandle() {
        ownHandle = TextFieldState(shownHandle)
    }

    private val chosenHandle get() = ownHandle?.text?.toString()
    private val birthDigits get() = birthDate.text.toString()
    val name get() = displayName.text.trim().toString()
    private val suggested get() = HandleSuggestion.make(name)

    /** 서버에 물어볼 아이디. 이름을 적기 전에는 묻지 않는다. */
    val wantedHandle: String? get() = chosenHandle ?: suggested.takeIf { name.isNotEmpty() }
    private val free get() = lookup?.takeIf { it.first == wantedHandle }?.second
    val shownHandle get() = chosenHandle ?: free?.handle ?: suggested
    private val isHandleValid get() = chosenHandle?.matches(handles) ?: true
    val isChosenHandleTaken get() = chosenHandle != null && isHandleValid && free?.available == false
    val isBirthDateWrong get() = birthDigits.length == BirthDate.LENGTH && BirthDate.plain(birthDigits) == null
    val isBirthDateDone get() = BirthDate.plain(birthDigits) != null
    val isReady get() = name.length in 1..40 && isHandleValid && !isChosenHandleTaken && isBirthDateDone && acceptsTerms

    /** 입력이 잠깐 멈췄을 때만 묻는다. 확인에 실패해도 가입은 막지 않는다. 최종 판정은 가입 요청이 한다. */
    suspend fun lookUpHandle() {
        val wanted = wantedHandle?.takeIf { isHandleValid } ?: return
        delay(350.milliseconds)
        lookup = wanted to (ask(wanted) ?: return)
    }

    /** 자동으로 지은 아이디가 그 사이에 겹치면, 고치라고 하지 않고 다른 숫자를 붙여 한 번 더 가입한다. */
    suspend fun <T> register(send: suspend (MemberProfile) -> T): T {
        val birth = BirthDate.plain(birthDigits) ?: throw ApiError.Contract("생년월일")
        fun profile(handle: String) = MemberProfile(handle, name, birth, acceptsTerms, acceptsMarketing)
        chosenHandle?.let { return send(profile(it)) }
        return try {
            send(profile(freeHandle(suggested)))
        } catch (error: ApiError) {
            if (error.code != ErrorCode.UserHandleTaken) throw error
            send(profile(freeHandle(numbered(suggested))))
        }
    }

    private suspend fun ask(wanted: String): FreeHandle? = try {
        api.send(AccountEndpoints.freeHandle(wanted))
    } catch (_: ApiError) {
        null
    }

    private suspend fun freeHandle(wanted: String): String = ask(wanted)?.handle ?: if (wanted.length >= 3) wanted else numbered(wanted)

    private fun numbered(base: String) = base.take(HandleSuggestion.MAX_LENGTH - 4).ifEmpty { "user" } + Random.nextInt(1000, 10_000)

    private companion object {
        val handles = Regex("[a-z0-9_]{3,20}")
    }
}
