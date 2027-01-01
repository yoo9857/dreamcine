package kr.signpost.ilog.core.data

import android.util.AtomicFile
import java.io.File
import java.io.IOException
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json

/** 값 하나를 담는 파일. 쓰다가 꺼져도 이전 내용이 남는다. 읽지 못하면 없는 것으로 친다. */
internal class JsonFile<T>(file: File, private val serializer: KSerializer<T>) {
    private val atomic = AtomicFile(file)

    fun read(): T? = try {
        if (atomic.baseFile.exists()) json.decodeFromString(serializer, atomic.readFully().decodeToString()) else null
    } catch (error: IOException) {
        Trace.fault("file", "${atomic.baseFile.name} 읽기 실패", error)
        null
    } catch (error: SerializationException) {
        Trace.fault("file", "${atomic.baseFile.name} 형식이 다름", error)
        null
    }

    @Synchronized
    fun write(value: T) {
        try {
            atomic.baseFile.parentFile?.mkdirs()
            val output = atomic.startWrite()
            try {
                output.write(json.encodeToString(serializer, value).encodeToByteArray())
                atomic.finishWrite(output)
            } catch (error: IOException) {
                atomic.failWrite(output)
                throw error
            }
        } catch (error: IOException) {
            Trace.fault("file", "${atomic.baseFile.name} 저장 실패", error)
        }
    }

    private companion object {
        val json = Json { ignoreUnknownKeys = true }
    }
}
