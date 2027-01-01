package kr.signpost.ilog.core.data

import android.content.Context
import androidx.datastore.core.CorruptionException
import androidx.datastore.core.DataStore
import androidx.datastore.core.DataStoreFactory
import androidx.datastore.core.Serializer
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.datastore.dataStoreFile
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.InputStream
import java.io.OutputStream
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kr.signpost.ilog.core.model.Audience
import kr.signpost.ilog.core.model.Genre
import kr.signpost.ilog.core.model.TasteProfile

/** 첫 실행 때 정하고 설정에서 바꾸는 것들. 이 기기에만 저장한다. */
@Serializable
data class Settings(
    val isOnboarded: Boolean = false,
    /** 아직 고르지 않았다면 가장 좁게 시작한다. */
    val audience: Audience = Audience.Child,
    val recordsActivity: Boolean = false,
    /** `null` 이면 아직 묻지 않았다. 건너뛰면 빈 값이 된다. */
    val taste: TasteProfile? = null,
    /** 고른 장르의 작품. 다음에 켤 때 기다리지 않고 바로 순서를 정하려고 남겨 둔다. */
    val genreWorks: Map<String, Genre> = emptyMap(),
    /** 모바일 데이터에서는 낮은 화질로 보고, 누르지 않은 영상은 미리 받지 않는다. */
    val savesData: Boolean = false,
    val recentSearches: List<String> = emptyList(),
)

@Singleton
class SettingsStore @Inject constructor(@ApplicationContext context: Context, @AppScope private val scope: CoroutineScope) {
    private val store: DataStore<Settings> = DataStoreFactory.create(
        serializer = SettingsFile,
        // 파일이 깨지면 처음부터 다시 묻는다. 앱이 켜지지 않는 것보다 낫다.
        corruptionHandler = ReplaceFileCorruptionHandler { Settings() },
        scope = scope,
        produceFile = { context.dataStoreFile("settings.json") },
    )

    /** `null` 은 아직 읽는 중이다. 그동안은 시작 화면이 떠 있다. */
    val state: StateFlow<Settings?> = store.data.stateIn(scope, SharingStarted.Eagerly, null)

    val now: Settings get() = state.value ?: Settings()

    fun update(change: (Settings) -> Settings) {
        scope.launch {
            runCatching { store.updateData(change) }.onFailure { Trace.fault("settings", "설정 저장 실패", it) }
        }
    }

    fun addSearch(text: String) = update { settings ->
        settings.copy(recentSearches = (listOf(text) + settings.recentSearches.filterNot { it.equals(text, ignoreCase = true) }).take(RECENT_LIMIT))
    }

    private object SettingsFile : Serializer<Settings> {
        private val json = Json {
            ignoreUnknownKeys = true
            coerceInputValues = true
        }
        override val defaultValue = Settings()

        override suspend fun readFrom(input: InputStream): Settings = try {
            json.decodeFromString(input.readBytes().decodeToString())
        } catch (error: SerializationException) {
            throw CorruptionException("설정을 읽지 못함", error)
        }

        override suspend fun writeTo(t: Settings, output: OutputStream) = output.write(json.encodeToString(t).encodeToByteArray())
    }

    private companion object {
        const val RECENT_LIMIT = 8
    }
}
