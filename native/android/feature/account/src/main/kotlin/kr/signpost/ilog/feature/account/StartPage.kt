package kr.signpost.ilog.feature.account

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.shared.LocalStores

private val shade = Theme.fade(0f to Color.Black.copy(alpha = 0.3f), 0.45f to Theme.background.copy(alpha = 0.35f), 0.92f to Theme.background, 1f to Theme.background)

/** 들어오는 길을 고르는 첫 화면. Google 이 가장 빠르므로 맨 위에 둔다. */
@Composable
internal fun StartPage(model: AccountViewModel, onClose: () -> Unit) {
    val context = LocalContext.current
    val wallet by LocalStores.current.rewards.state.collectAsStateWithLifecycle()
    BoxWithConstraints(Modifier.fillMaxSize(), Alignment.TopCenter) {
        Image(painterResource(DesignR.drawable.cinema), null, Modifier.fillMaxWidth().fillMaxHeight(0.62f), contentScale = ContentScale.Crop)
        Box(Modifier.fillMaxWidth().fillMaxHeight(0.62f).background(shade))
        Column(
            Modifier.verticalScroll(rememberScrollState()).widthIn(max = 520.dp).heightIn(min = maxHeight).navigationBarsPadding().padding(horizontal = 24.dp).padding(top = 96.dp, bottom = 12.dp),
            Arrangement.spacedBy(12.dp, Alignment.Bottom),
            Alignment.CenterHorizontally,
        ) {
            Text("로그인하고\n이어서 보세요", Modifier.fillMaxWidth().semantics { heading() }, style = Type.largeTitle)
            val free = wallet.rewards?.freeEpisodesLeft ?: 0
            Text(
                if (free > 0) "가입하면 바로 ${free}편을 무료로 보고, 14일 동안 보너스 크레딧을 2배로 받아요." else "보던 자리, 좋아요, 팔로우가 휴대폰을 바꿔도 그대로 남아요.",
                Modifier.fillMaxWidth().padding(bottom = 14.dp),
                style = Type.body,
                color = Theme.secondary,
            )
            Message(model.message, Modifier.fillMaxWidth())
            if (model.googleClientId != null) {
                Way("Google로 계속하기", back = Color.White, front = Color.Black, isBusy = model.isBusy, onClick = { model.google(context) }) {
                    Image(painterResource(DesignR.drawable.google_g), null, Modifier.size(20.dp))
                }
            }
            Way("이메일로 로그인", back = Theme.veil(0.12f), front = Theme.text, isBusy = false, onClick = { model.open(Page.SignIn) })
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("처음이신가요?", style = Type.subheadline, color = Theme.secondary)
                TextLink("이메일로 가입", { model.open(Page.SignUp) }, Modifier.padding(start = 4.dp))
            }
        }
        Box(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 8.dp, vertical = 4.dp)) { GlyphButton(Glyph.Close, "닫기", onClose, size = 24.dp) }
    }
}

@Composable
private fun Way(text: String, back: Color, front: Color, isBusy: Boolean, onClick: () -> Unit, mark: @Composable () -> Unit = {}) {
    Box(Modifier.pressable(!isBusy, onClick = onClick).fillMaxWidth().background(back, CircleShape).heightIn(min = 52.dp).padding(horizontal = 20.dp), Alignment.Center) {
        Row(Modifier.alpha(if (isBusy) 0f else 1f), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            mark()
            Text(text, Modifier.padding(vertical = 12.dp), style = Type.body.semibold, color = front, textAlign = TextAlign.Center)
        }
        if (isBusy) CircularProgressIndicator(Modifier.size(22.dp), front, 2.5.dp)
    }
}
