package kr.signpost.ilog.core.data

object Links {
    const val SITE = "https://dreamfixo.com"
    const val TERMS = "$SITE/terms"
    const val PRIVACY = "$SITE/privacy"
    const val NOTICES = "$SITE/notices"
    const val OPEN_CALLS = "$SITE/events"

    /** 웹의 `content/contact.ts` 와 같은 주소. */
    const val SUPPORT = "mailto:dreamfixo365@gmail.com"

    const val STUDIO = "$SITE/studio"
    const val APP_STORE_SUBSCRIPTIONS = "https://apps.apple.com/account/subscriptions"

    fun playSubscription(app: String) = "https://play.google.com/store/account/subscriptions?sku=kr.signpost.ilog.vip&package=$app"

    fun watch(id: String) = "$SITE/watch/$id"

    fun series(id: String) = "$SITE/series/$id"

    fun channel(handle: String) = "$SITE/u/$handle"

    fun page(path: String) = "$SITE/$path"
}
