package kr.signpost.ilog.shared

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.model.EpisodeUnlock
import kr.signpost.ilog.core.model.Rewards
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.player.PlayerEngine
import kr.signpost.ilog.designsystem.Chip
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Spinner
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.AppTab
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Router
import kr.signpost.ilog.navigation.Sheet

/** 크레딧을 받고 쓸 수 있는 사람인가. 체험판은 로그인하지 않아도 눌러 볼 수 있다. */
@Composable
fun hasWallet(): Boolean = signedInHandle() != null || LocalStores.current.rewards.isDemo

/** 크레딧을 받는 행동의 공통 문. 지갑이 없으면 행동 대신 로그인 화면을 연다. */
@Composable
fun rememberCreditGate(): (suspend () -> Unit) -> Unit {
    val member = rememberMemberGate()
    val scope = rememberCoroutineScope()
    val isDemo = LocalStores.current.rewards.isDemo
    return remember(member, scope, isDemo) {
        { action ->
            if (isDemo) scope.launch { action() } else member(action)
        }
    }
}

/**
 * 앞부분을 다 본 회차를 여는 자리. 무료 편수를 먼저 쓰고, 다 썼으면 크레딧으로 연다.
 * [opensFreely] 는 보려고 들어온 시청 화면이다. 남은 무료 편수를 스스로 쓰고, 넘겨 보는 화면에서는 묻는다.
 */
@Composable
internal fun LockPanel(engine: PlayerEngine, opensFreely: Boolean, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val store = LocalStores.current.rewards
    val scope = rememberCoroutineScope()
    val state by store.state.collectAsStateWithLifecycle()
    val opened by store.opened.collectAsStateWithLifecycle()
    val isMember = hasWallet()
    var isOpening by remember { mutableStateOf(false) }
    val rewards = state.rewards

    suspend fun open() {
        if (isOpening) return
        isOpening = true
        try {
            val result = store.unlock(engine.ref.id, engine.ref.title) ?: return
            if (result.isOpen) router.tellSpent(result)
        } catch (error: ApiError) {
            router.say(error)
        } finally {
            isOpening = false
        }
    }
    // 다른 화면에서 이미 연 작품이면 묻지 않고 잇는다. 제도가 꺼졌을 때도 막을 이유가 없다.
    LaunchedEffect(opened, state.isOff) { if (engine.ref.id in opened || state.isOff) engine.unlock() }
    LaunchedEffect(rewards == null) { if (rewards == null) store.refresh() else if (opensFreely && isMember && rewards.freeEpisodesLeft > 0) open() }

    Column(
        // 뒤의 조작부로 손길이 새지 않게 한다. 위아래로 넘기는 움직임은 그대로 지나간다.
        modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.82f)).pointerInput(Unit) { detectTapGestures {} }.padding(16.dp),
        Arrangement.spacedBy(6.dp, Alignment.CenterVertically),
        Alignment.CenterHorizontally,
    ) {
        if (isOpening || (rewards == null && state.error == null)) return@Column Spinner()
        if (rewards == null) {
            Text(state.error?.userMessage.orEmpty(), style = Type.footnote, color = Theme.secondary, textAlign = TextAlign.Center)
            return@Column Chip("다시 시도", { scope.launch { store.refresh() } })
        }
        val canOpen = rewards.openable > 0
        Image(painterResource(if (rewards.freeEpisodesLeft > 0) DesignR.drawable.art_ticket else DesignR.drawable.art_coins), null, Modifier.size(54.dp))
        Text(headline(rewards, isMember), style = Type.headline, textAlign = TextAlign.Center)
        Text(detail(rewards, isMember), style = Type.footnote.tabular, color = Theme.secondary, textAlign = TextAlign.Center)
        Row(Modifier.padding(top = 6.dp)) {
            when {
                !isMember -> Chip("로그인", { router.sheet = Sheet.SignIn }, isSelected = true)
                canOpen -> Chip(if (rewards.freeEpisodesLeft > 0) "무료로 이어 보기" else "${rewards.episodeCost} 크레딧으로 이어 보기", { scope.launch { open() } }, isSelected = true)
                else -> Chip("크레딧 모으러 가기", { router.select(AppTab.Bonus) }, isSelected = true)
            }
        }
    }
}

private fun headline(rewards: Rewards, isMember: Boolean) = when {
    !isMember -> "미리보기가 끝났어요"
    rewards.freeEpisodesLeft > 0 -> "무료로 이어 볼 수 있어요"
    rewards.balance >= rewards.episodeCost -> "크레딧으로 이어 볼 수 있어요"
    else -> "크레딧이 ${rewards.episodeCost - rewards.balance} 모자라요"
}

private fun detail(rewards: Rewards, isMember: Boolean) = when {
    !isMember -> "로그인하면 ${rewards.freeEpisodesLeft}편을 무료로 볼 수 있어요."
    rewards.freeEpisodesLeft > 0 -> "무료 시청 ${rewards.freeEpisodesLeft}편 남음"
    else -> "한 편 ${rewards.episodeCost} · 내 크레딧 ${rewards.balance}"
}

private fun Router.tellSpent(result: EpisodeUnlock) = when (result.spent) {
    EpisodeUnlock.Spent.None -> Unit
    EpisodeUnlock.Spent.Free -> say("무료 시청 1편을 썼어요. ${result.rewards.freeEpisodesLeft}편 남았어요.")
    EpisodeUnlock.Spent.Credits -> say("${result.rewards.episodeCost} 크레딧을 썼어요. ${result.rewards.balance} 남았어요.")
}
