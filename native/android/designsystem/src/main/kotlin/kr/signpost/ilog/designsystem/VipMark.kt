package kr.signpost.ilog.designsystem

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** VIP 를 뜻하는 단 하나의 마크. 이름 옆, 지갑, 배너, 안내 창이 모두 같은 그림을 쓴다. */
@Composable
fun VipMark(modifier: Modifier = Modifier, height: Dp = 20.dp) = Image(painterResource(R.drawable.art_vip_mark), "VIP", modifier.height(height))
