package kr.signpost.ilog.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.model.StoreKind
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.rememberSubscriptionManager

@Composable
private fun SettingsPage(title: String, content: @Composable ColumnScope.() -> Unit) {
    val router = LocalRouter.current
    FloatingBarScreen(router::back, Modifier.background(Theme.background), title = title) {
        Column(
            Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).statusBarsPadding().navigationBarsPadding().padding(top = floatingBarHeight + 8.dp, bottom = 32.dp).padding(horizontal = 20.dp),
            Arrangement.spacedBy(22.dp),
            Alignment.CenterHorizontally,
        ) {
            Column(Modifier.widthIn(max = 640.dp).fillMaxWidth(), Arrangement.spacedBy(22.dp), content = content)
        }
    }
}

@Composable
private fun GuestNote() {
    val router = LocalRouter.current
    PromptView(Glyph.Person, "로그인하면 볼 수 있어요", "계정과 구독을 여기에서 관리해요.", action = "로그인") { router.sheet = Sheet.SignIn }
}

/** 계정, 구독, 로그아웃, 삭제. */
@Composable
fun AccountScreen() {
    val router = LocalRouter.current
    val stores = LocalStores.current
    val context = LocalContext.current
    val model = hiltViewModel<AccountActions>()
    val me by stores.session.me.collectAsStateWithLifecycle()
    val wallet by stores.rewards.state.collectAsStateWithLifecycle()
    val vip = wallet.rewards?.vip
    val manage = rememberSubscriptionManager(vip?.store)
    SettingsPage("계정") {
        val self = me ?: return@SettingsPage GuestNote()
        Group {
            Line("이메일", self.email)
            Line("아이디", "@${self.handle}")
            Line("로그인 방법", if (self.hasPassword) "이메일과 비밀번호" else "Google 또는 Apple")
        }
        Group {
            Line(if (self.hasPassword) "비밀번호 바꾸기" else "비밀번호 만들기", "메일로 링크를 보내 드려요") { model.mailPassword(self.email, router) }
            if (vip != null && !stores.rewards.isDemo) {
                Line("VIP 구독 관리", if (vip.isActive) "사용 중" else "사용하지 않음") { if (vip.isActive) manage() else router.open(Route.Bonus) }
                Line("구매 복원", "산 구독이 보이지 않을 때") { model.restore(router) }
            }
        }
        Group {
            Line("로그아웃") { model.signOut(context, router) }
            Line("계정 삭제", color = Theme.danger) { router.open(Route.DeleteAccount) }
        }
        Text("크레딧과 VIP, 연 작품은 계정에 저장돼요. 휴대폰을 바꾸거나 앱을 지워도 같은 계정으로 로그인하면 그대로 돌아와요.", style = Type.footnote, color = Theme.muted)
    }
}

/** 되돌릴 수 있는 기간과, 따로 해지해야 하는 구독을 먼저 말한다. */
@Composable
fun DeleteAccountScreen() {
    val router = LocalRouter.current
    val stores = LocalStores.current
    val model = hiltViewModel<AccountActions>()
    val me by stores.session.me.collectAsStateWithLifecycle()
    val wallet by stores.rewards.state.collectAsStateWithLifecycle()
    val password = rememberTextFieldState()
    val reason = rememberTextFieldState()
    var confirms by remember { mutableStateOf(false) }
    val vip = wallet.rewards?.vip?.takeIf { it.isActive && !stores.rewards.isDemo }
    val manage = rememberSubscriptionManager(vip?.store)
    SettingsPage("계정 삭제") {
        val self = me ?: return@SettingsPage GuestNote()
        Text("정말 떠나시나요?", style = Type.title2)
        Text("프로필, 활동 기록, 모아 둔 크레딧이 사라져요. 30일 안에는 메일로 보내 드리는 링크로 되돌릴 수 있고, 그 뒤에는 복구할 수 없어요.", style = Type.body, color = Theme.secondary)
        if (vip != null) {
            Column(Modifier.clip(RoundedCornerShape(Theme.Radius.medium)).background(Theme.vip.copy(alpha = 0.12f)).fillMaxWidth().padding(16.dp), Arrangement.spacedBy(8.dp)) {
                Text("VIP 구독은 따로 해지해야 해요", style = Type.headline, color = Theme.vip)
                Text("구독은 ${if (vip.store == StoreKind.AppStore) "App Store" else "Google Play"}가 관리해서, 계정을 지워도 결제는 멈추지 않아요. 먼저 해지해 주세요.", style = Type.subheadline, color = Theme.secondary)
                TextLink("구독 관리", manage)
            }
        }
        // 비밀번호 없이 만든 계정에는 묻지 않는다.
        if (self.hasPassword) InputField("비밀번호", password, autofill = ContentType.Password, keyboard = KeyboardType.Password, isSecret = true)
        InputField("떠나는 이유 (선택)", reason, action = ImeAction.Default, lines = 5, clean = only(500))
        Message(model.message)
        PrimaryButton("계정 삭제", { confirms = true }, Modifier.fillMaxWidth(), enabled = !self.hasPassword || password.text.isNotEmpty(), isBusy = model.isBusy)
    }
    if (confirms) {
        AlertDialog(
            { confirms = false },
            { TextButton({ confirms = false; model.delete(password.text.toString().takeIf { me?.hasPassword == true }, reason.text.toString(), router) }) { Text("계정 삭제", color = Theme.danger) } },
            dismissButton = { TextButton({ confirms = false }) { Text("그만두기", color = Theme.text) } },
            title = { Text("정말 삭제할까요?") },
            containerColor = Theme.elevated,
        )
    }
}

@Composable
private fun Group(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.clip(RoundedCornerShape(Theme.Radius.large)).background(Theme.veil(0.06f)), content = content)
}

@Composable
private fun Line(title: String, value: String? = null, color: Color = Theme.text, onClick: (() -> Unit)? = null) {
    Row(
        (if (onClick != null) Modifier.pressable(onClick = onClick) else Modifier).fillMaxWidth().heightIn(min = 54.dp).padding(horizontal = 18.dp, vertical = 9.dp),
        Arrangement.spacedBy(12.dp),
        Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) {
            Text(title, style = Type.subheadline.semibold, color = color)
            if (value != null) Text(value, style = Type.footnote, color = Theme.muted)
        }
        if (onClick != null) Box { GlyphIcon(Glyph.ChevronRight, size = 16.dp, tint = Theme.muted) }
    }
}
