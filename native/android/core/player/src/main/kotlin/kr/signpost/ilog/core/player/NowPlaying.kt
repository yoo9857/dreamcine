package kr.signpost.ilog.core.player

import android.content.Context
import androidx.media3.session.MediaSession
import java.util.UUID

/** 이어폰 단추, 작은 창의 단추, 시계가 이 재생을 멈추고 잇게 한다. 보는 화면이 사라질 때 닫는다. */
class NowPlaying(context: Context, engine: PlayerEngine) : AutoCloseable {
    // 같은 이름의 세션이 둘이면 시스템이 앱을 멈춘다. 같은 작품을 겹쳐 열어도 되도록 매번 새 이름을 쓴다.
    private val session = MediaSession.Builder(context, engine.player).setId(UUID.randomUUID().toString()).build()

    override fun close() = session.release()
}
