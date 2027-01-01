package kr.signpost.ilog.feature.account

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.SessionStore
import kr.signpost.ilog.core.data.VipPurchases
import kr.signpost.ilog.core.network.AccountEndpoints
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.ErrorCode
import kr.signpost.ilog.navigation.Router

/** 계정 화면에서 누르는 일들. 하나가 끝나기 전에는 다음 것을 받지 않는다. */
@HiltViewModel
internal class AccountActions @Inject constructor(
    private val api: Api,
    private val session: SessionStore,
    private val vip: VipPurchases,
    private val google: GoogleIdentity,
) : ViewModel() {
    var isBusy by mutableStateOf(false)
        private set
    var message by mutableStateOf<String?>(null)
        private set

    fun mailPassword(email: String, router: Router) = work {
        api.send(AccountEndpoints.forgotPassword(email))
        router.say("비밀번호 링크를 메일로 보냈어요.")
    }

    fun restore(router: Router) = work {
        val outcome = vip.restore()
        if (outcome.message.isNotEmpty()) router.say(outcome.message, outcome.isError)
    }

    fun signOut(context: Context, router: Router) = work {
        session.signOut()
        google.forget(context)
        router.popToRoot()
        router.say("로그아웃했어요.")
    }

    fun delete(password: String?, reason: String, router: Router) = work {
        session.deleteAccount(password, reason.trim().ifEmpty { null })
        router.popToRoot()
        router.say("삭제를 접수했어요. 되돌리는 방법은 메일로 보냈어요.")
    }

    private fun work(action: suspend () -> Unit) {
        if (isBusy) return
        isBusy = true
        message = null
        viewModelScope.launch {
            try {
                action()
            } catch (error: ApiError) {
                message = if (error.code == ErrorCode.AuthInvalidCredentials) "비밀번호가 맞지 않아요." else error.userMessage
            } finally {
                isBusy = false
            }
        }
    }
}
