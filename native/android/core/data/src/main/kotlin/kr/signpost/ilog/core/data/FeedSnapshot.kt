package kr.signpost.ilog.core.data

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kr.signpost.ilog.core.model.FeedItem

@Serializable
data class FeedSnapshot(
    /** 좋아요 표시가 사람마다 다르므로 다른 계정의 것은 쓰지 않는다. */
    val owner: String? = null,
    val popular: List<FeedItem>,
    val latest: List<FeedItem>,
)

/** 지난번에 본 홈. 앱을 켜자마자 이것을 보여 주고, 새 목록은 뒤에서 받아 바꾼다. */
@Singleton
class SnapshotStore @Inject constructor(@ApplicationContext context: Context, @AppScope private val scope: CoroutineScope) {
    private val file = JsonFile(File(context.cacheDir, "home-v1.json"), FeedSnapshot.serializer())

    /** 첫 화면에 내용이 있으려면 바로 읽어야 한다. 40개 안팎의 작은 파일 하나다. */
    fun load(owner: String?): FeedSnapshot? = file.read()?.takeIf { it.owner == owner }

    fun save(snapshot: FeedSnapshot) {
        scope.launch(Dispatchers.IO) { file.write(snapshot) }
    }
}
