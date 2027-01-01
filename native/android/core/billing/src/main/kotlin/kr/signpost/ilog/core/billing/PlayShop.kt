package kr.signpost.ilog.core.billing

import android.app.Activity
import android.content.Context
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import kotlin.coroutines.resume
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kr.signpost.ilog.core.data.OwnedPurchase
import kr.signpost.ilog.core.data.ShopEvent
import kr.signpost.ilog.core.data.ShopException
import kr.signpost.ilog.core.data.ShopFault
import kr.signpost.ilog.core.data.Trace
import kr.signpost.ilog.core.data.VipPlan
import kr.signpost.ilog.core.data.VipShop

/**
 * Google Play 의 구독 가게. 사고 가진 것을 묻기만 하고, VIP 를 켜는 판단은 하지 않는다.
 * 구매 확인(acknowledge)은 서버가 적은 다음에 한다. 앱이 먼저 확인하면 서버가 모르는 결제가 생길 수 있다.
 */
class PlayShop(context: Context) : VipShop {
    private val news = Channel<ShopEvent>(Channel.UNLIMITED)
    override val events: Flow<ShopEvent> = news.receiveAsFlow()

    private val client by lazy {
        BillingClient.newBuilder(context)
            .setListener { result, purchases -> tell(result, purchases.orEmpty()) }
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build()
    }
    private val connecting = Mutex()

    /** 마지막으로 보여 준 요금제. 결제 창에는 이때 받은 표(offerToken)를 그대로 건넨다. */
    private var product: ProductDetails? = null

    override suspend fun plans(): List<VipPlan> {
        connect()
        val item = QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.SUBS).build()
        val params = QueryProductDetailsParams.newBuilder().setProductList(listOf(item)).build()
        val found = suspendCancellableCoroutine { waiting ->
            client.queryProductDetailsAsync(params) { result, answer -> if (waiting.isActive) waiting.resume(result to answer.productDetailsList) }
        }
        require(found.first)
        val details = found.second.firstOrNull { it.productId == PRODUCT } ?: throw ShopException(ShopFault.Unavailable)
        product = details
        return VipPlan.Period.entries.mapNotNull { period ->
            // 할인 행사가 붙은 것은 값이 바뀌는 때를 따로 적어야 한다. 늘 같은 값인 기본 요금제만 판다.
            val price = details.base(period)?.pricingPhases?.pricingPhaseList?.lastOrNull() ?: return@mapNotNull null
            VipPlan(period, price.formattedPrice, price.priceAmountMicros)
        }.ifEmpty { throw ShopException(ShopFault.Unavailable) }
    }

    override suspend fun buy(activity: Activity, plan: VipPlan, account: String) {
        connect()
        if (product == null) plans()
        val details = product ?: throw ShopException(ShopFault.Unavailable)
        val offer = details.base(plan.period) ?: throw ShopException(ShopFault.Unavailable)
        val item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details).setOfferToken(offer.offerToken).build()
        val params = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(item)).setObfuscatedAccountId(account).build()
        require(withContext(Dispatchers.Main) { client.launchBillingFlow(activity, params) })
    }

    override suspend fun owned(): List<OwnedPurchase> {
        connect()
        val params = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build()
        val found = suspendCancellableCoroutine { waiting ->
            client.queryPurchasesAsync(params) { result, purchases -> if (waiting.isActive) waiting.resume(result to purchases) }
        }
        require(found.first)
        return found.second.mapNotNull(::owned)
    }

    private fun tell(result: BillingResult, purchases: List<Purchase>) {
        when (result.responseCode) {
            BillingResponseCode.OK -> purchases.mapNotNull(::owned).forEach { news.trySend(ShopEvent.Bought(it)) }
            BillingResponseCode.USER_CANCELED -> news.trySend(ShopEvent.Cancelled)
            else -> news.trySend(ShopEvent.Failed(fault(result)))
        }
    }

    private fun owned(purchase: Purchase): OwnedPurchase? = when {
        purchase.productsList.none { it.productId == PRODUCT } -> null
        purchase.purchaseState == Purchase.PurchaseState.PURCHASED -> OwnedPurchase(purchase.purchaseToken, isPending = false)
        purchase.purchaseState == Purchase.PurchaseState.PENDING -> OwnedPurchase(purchase.purchaseToken, isPending = true)
        else -> null
    }

    private fun ProductDetails.base(period: VipPlan.Period) = subscriptionOfferDetails?.firstOrNull { it.basePlanId == period.id && it.offerId == null }

    private suspend fun connect() = connecting.withLock {
        if (client.isReady) return@withLock
        val result = suspendCancellableCoroutine { waiting ->
            client.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(result: BillingResult) {
                    if (waiting.isActive) waiting.resume(result)
                }

                // 끊긴 연결은 라이브러리가 다시 잇는다.
                override fun onBillingServiceDisconnected() {
                    if (waiting.isActive) waiting.resume(null)
                }
            })
        }
        require(result ?: throw ShopException(ShopFault.Offline))
    }

    private fun require(result: BillingResult) {
        if (result.responseCode != BillingResponseCode.OK) throw ShopException(fault(result))
    }

    private fun fault(result: BillingResult): ShopFault {
        Trace.note("vip", "Google Play 응답 ${result.responseCode}")
        return when (result.responseCode) {
            BillingResponseCode.BILLING_UNAVAILABLE, BillingResponseCode.FEATURE_NOT_SUPPORTED, BillingResponseCode.ITEM_UNAVAILABLE -> ShopFault.Unavailable
            BillingResponseCode.NETWORK_ERROR, BillingResponseCode.SERVICE_UNAVAILABLE, BillingResponseCode.SERVICE_DISCONNECTED -> ShopFault.Offline
            BillingResponseCode.ITEM_ALREADY_OWNED -> ShopFault.AlreadyOwned
            else -> ShopFault.Broken
        }
    }

    private companion object {
        /** `packages/core` 의 `PLAY_VIP.productId`. `:checks` 가 같은지 본다. */
        const val PRODUCT = "kr.signpost.ilog.vip"
    }
}
