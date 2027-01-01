package kr.signpost.ilog.shared

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.model.PublicUser
import kr.signpost.ilog.core.model.ReportReason
import kr.signpost.ilog.core.model.ReportTarget
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.core.network.ErrorCode
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.navigation.LocalRouter

/**
 * 더보기 메뉴의 신고와 차단. 로그인한 사람만 할 수 있어, 비회원이 누르면 로그인으로 이어진다.
 * [extras] 에 그 화면만의 항목을 먼저 놓는다.
 */
@Composable
fun SafetyMenu(isOpen: Boolean, onDismiss: () -> Unit, target: ReportTarget?, user: PublicUser?, extras: @Composable ColumnScope.() -> Unit = {}) {
    val router = LocalRouter.current
    val stores = LocalStores.current
    val gate = rememberMemberGate()
    var isReporting by remember { mutableStateOf(false) }
    val isMine = user != null && user.handle == signedInHandle()
    DropdownMenu(isOpen, onDismiss, containerColor = Theme.overlay) {
        extras()
        if (!isMine) {
            if (target != null) {
                MenuOption(Glyph.Flag, "${target.kind.label} 신고", {
                    onDismiss()
                    gate { isReporting = true }
                })
            }
            if (user != null) {
                MenuOption(Glyph.Shield, "${user.displayName} 차단", {
                    onDismiss()
                    gate {
                        stores.engagement.block(user.handle)
                        router.say("${user.displayName}님을 차단했어요. 작품과 댓글이 보이지 않아요.")
                    }
                }, Theme.danger)
            }
        }
    }
    if (isReporting && target != null) {
        ReportSheet(target, { isReporting = false }) { reason ->
            isReporting = false
            gate {
                try {
                    stores.api.send(Endpoints.report(target, reason))
                } catch (error: ApiError) {
                    // 이미 신고한 것이면 원하는 일이 끝나 있다.
                    if (error.code != ErrorCode.ReportDuplicate) throw error
                }
                router.say("신고를 접수했어요. 확인하고 조치할게요.")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ReportSheet(target: ReportTarget, onDismiss: () -> Unit, onPick: (ReportReason) -> Unit) {
    ModalBottomSheet(onDismiss, shape = RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp), containerColor = Theme.elevated) {
        Column(Modifier.verticalScroll(rememberScrollState()).navigationBarsPadding().padding(horizontal = Theme.gutter).padding(bottom = 12.dp)) {
            Text("${target.kind.label} 신고", Modifier.semantics { heading() }, style = Type.title3)
            Text("어떤 문제가 있나요? 신고한 사람이 누구인지는 알리지 않아요.", Modifier.padding(top = 4.dp, bottom = 10.dp), style = Type.footnote, color = Theme.secondary)
            ReportReason.entries.forEach { reason ->
                Row(Modifier.pressable { onPick(reason) }.fillMaxWidth().heightIn(min = 50.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(reason.label, Modifier.weight(1f), style = Type.body)
                    GlyphIcon(Glyph.ChevronRight, size = 15.dp, tint = Theme.muted)
                }
            }
        }
    }
}

@Composable
fun MenuOption(glyph: Glyph, label: String, onClick: () -> Unit, color: Color = Theme.text) = DropdownMenuItem(
    { Text(label, style = Type.subheadline, color = color) },
    onClick,
    leadingIcon = { GlyphIcon(glyph, size = 19.dp, tint = color) },
)
