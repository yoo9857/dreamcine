package kr.signpost.ilog.shared

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.navigation.LocalRouter

/** 시청 기록을 모두 지우기 전에 한 번 더 묻는다. 보관함과 관람 설정이 함께 쓴다. */
@Composable
fun ClearHistoryDialog(onDismiss: () -> Unit) {
    val router = LocalRouter.current
    val stores = LocalStores.current
    AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton({
                onDismiss()
                stores.history.clear()
                stores.activity.clear()
                router.say("시청 기록을 지웠어요.")
            }) { Text("지우기", color = Theme.danger) }
        },
        dismissButton = { TextButton(onDismiss) { Text("취소", color = Theme.text) } },
        title = { Text("시청 기록을 모두 지울까요?", style = Type.title3) },
        text = { Text("이 기기에 남은 기록과 이어보기 위치, 이번 주 내 활동이 사라지고 되돌릴 수 없어요.", style = Type.subheadline, color = Theme.secondary) },
        containerColor = Theme.overlay,
    )
}
