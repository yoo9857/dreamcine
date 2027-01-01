package kr.signpost.ilog.feature.bonus

import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.text.NumberFormat
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.data.PurchaseOutcome
import kr.signpost.ilog.core.data.ShopException
import kr.signpost.ilog.core.data.VipPlan
import kr.signpost.ilog.designsystem.CheckedGlyph
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.Skeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.bold
import kr.signpost.ilog.designsystem.loadingLabel
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Sheet
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.rememberWebOpener
import kr.signpost.ilog.shared.signedInHandle

/** 요금제를 고르고 산다. 값, 결제 주기, 자동 갱신과 해지 방법을 누르기 전에 모두 보여 준다. (Google Play 구독 정책) */
@Composable
internal fun Plans(onDone: () -> Unit) {
    val vip = LocalStores.current.vip
    val router = LocalRouter.current
    val activity = LocalActivity.current
    val scope = rememberCoroutineScope()
    val isMember = signedInHandle() != null
    val isConfirming by vip.isConfirming.collectAsStateWithLifecycle()
    var turn by remember { mutableIntStateOf(0) }
    var plans by remember { mutableStateOf<List<VipPlan>?>(null) }
    var chosen by remember { mutableStateOf<VipPlan?>(null) }
    var fault by remember { mutableStateOf<String?>(null) }
    var isBuying by remember { mutableStateOf(false) }

    LaunchedEffect(turn) {
        fault = null
        try {
            plans = vip.plans().also { chosen = it.firstOrNull() }
        } catch (error: ShopException) {
            fault = error.fault.message
        }
    }
    LaunchedEffect(Unit) {
        vip.outcomes.collect { outcome ->
            isBuying = false
            when (outcome) {
                PurchaseOutcome.Active, PurchaseOutcome.Pending, PurchaseOutcome.Unconfirmed -> onDone()
                PurchaseOutcome.Cancelled -> Unit
                else -> fault = outcome.message
            }
        }
    }

    fun buy() {
        val plan = chosen ?: return
        if (!isMember) {
            onDone()
            router.sheet = Sheet.SignIn
            return
        }
        if (activity == null) return
        fault = null
        isBuying = true
        scope.launch {
            try {
                vip.buy(activity, plan)
            } catch (error: ShopException) {
                isBuying = false
                fault = error.fault.message
            }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        val shown = plans
        when {
            shown != null -> {
                val monthly = shown.firstOrNull { it.period == VipPlan.Period.Monthly }
                shown.forEach { plan -> PlanRow(plan, saving(plan, monthly), plan == chosen) { chosen = plan } }
            }
            fault == null -> Column(Modifier.loadingLabel(), Arrangement.spacedBy(10.dp)) { repeat(2) { Skeleton(Modifier.fillMaxWidth().heightIn(min = 62.dp), Theme.Radius.medium) } }
        }
        fault?.let { Text(it, Modifier.semantics { liveRegion = LiveRegionMode.Polite }, style = Type.footnote, color = Theme.danger) }
        val plan = chosen
        if (shown == null && fault != null) {
            PrimaryButton("다시 시도", { turn += 1 }, Modifier.fillMaxWidth())
        } else {
            PrimaryButton(
                when {
                    !isMember -> "로그인하고 VIP 시작하기"
                    plan == null -> "VIP 시작하기"
                    // "원" 으로 읽는 값만 받침이 있다.
                    else -> "${plan.price}${if ('₩' in plan.price) "으로" else "로"} 시작하기"
                },
                ::buy,
                Modifier.fillMaxWidth(),
                enabled = plan != null,
                isBusy = isBuying || isConfirming,
            )
        }
        if (plan != null) {
            Text(
                "${if (plan.period == VipPlan.Period.Yearly) "1년" else "1개월"}마다 ${plan.price}이 자동으로 결제돼요. 언제든 Google Play의 구독 메뉴에서 해지할 수 있고, 해지해도 낸 기간까지는 그대로 볼 수 있어요.",
                style = Type.caption,
                color = Theme.muted,
            )
        }
        Footer { scope.launch { vip.restore().let { if (it == PurchaseOutcome.Active) router.say(it.message).also { onDone() } else fault = it.message } } }
    }
}

@Composable
private fun Footer(onRestore: () -> Unit) {
    val openWeb = rememberWebOpener()
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(18.dp, Alignment.CenterHorizontally), Alignment.CenterVertically) {
        listOf("구매 복원" to onRestore, "이용약관" to { openWeb(Links.TERMS) }, "개인정보" to { openWeb(Links.PRIVACY) }).forEach { (label, action) ->
            Box(Modifier.pressable(onClick = action).heightIn(min = 48.dp), Alignment.Center) { Text(label, style = Type.footnote.semibold, color = Theme.secondary) }
        }
    }
}

@Composable
private fun PlanRow(plan: VipPlan, saving: Int?, isChosen: Boolean, onChoose: () -> Unit) {
    val shape = RoundedCornerShape(Theme.Radius.medium)
    Row(
        Modifier.selectable(isChosen, role = Role.RadioButton, onClick = onChoose)
            .background(if (isChosen) Theme.vip.copy(alpha = 0.1f) else Theme.veil(0.04f), shape)
            .border(if (isChosen) 1.5.dp else 1.dp, if (isChosen) Theme.vip else Theme.veil(0.1f), shape)
            .heightIn(min = 62.dp).padding(horizontal = 16.dp, vertical = 10.dp),
        Arrangement.spacedBy(12.dp),
        Alignment.CenterVertically,
    ) {
        if (isChosen) CheckedGlyph(Glyph.Circle, 20.dp, Theme.vip) else GlyphIcon(Glyph.Circle, size = 20.dp, tint = Theme.muted)
        Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(if (plan.period == VipPlan.Period.Yearly) "1년" else "1개월", style = Type.body.semibold)
                if (saving != null) Text("$saving% 저렴", Modifier.background(Theme.vip, CircleShape).padding(horizontal = 8.dp, vertical = 2.dp), style = Type.caption2.bold.tabular, color = Theme.background)
            }
            if (saving != null) Text("한 달에 약 ${monthlyShare(plan)}", style = Type.caption.tabular, color = Theme.muted)
        }
        Text(plan.price, style = Type.headline.tabular)
    }
}

/** 달마다 내는 것보다 얼마나 싼가. 스토어의 값에서 셈하므로 값을 바꿔도 어긋나지 않는다. */
internal fun saving(plan: VipPlan, monthly: VipPlan?): Int? {
    if (monthly == null || plan.period.months == 1 || monthly.micros <= 0) return null
    val full = monthly.micros * plan.period.months
    return ((full - plan.micros) * 100 / full).toInt().takeIf { it > 0 }
}

/** 화폐 표시는 스토어가 준 값의 모양을 따른다. "₩99,000" → "₩8,250" */
internal fun monthlyShare(plan: VipPlan): String {
    val share = NumberFormat.getIntegerInstance().format(plan.micros / 1_000_000 / plan.period.months)
    return plan.price.replace(Regex("""\d[\d,. ]*\d|\d"""), share)
}
