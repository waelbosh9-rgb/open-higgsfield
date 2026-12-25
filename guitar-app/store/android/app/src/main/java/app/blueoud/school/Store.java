package app.blueoud.school;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Google Play purchases. Two products open the whole school: one by the year, one for life. */
class Store {
    /** These ids must be the same in Play Console. */
    static final String YEAR = "full_year", LIFE = "full_life";

    interface Listener { void changed(String note); }

    private final Activity activity;
    private final Listener listener;
    private final SharedPreferences kept;
    private final BillingClient client;
    private final Map<String, ProductDetails> details = new LinkedHashMap<>();
    private boolean connecting;

    Store(Activity a, Listener l) {
        activity = a;
        listener = l;
        kept = a.getSharedPreferences("store", Context.MODE_PRIVATE);
        client = BillingClient.newBuilder(a)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .setListener((r, list) -> ui(() -> {
                    if (r.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null) accept(list);
                    else if (r.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) refresh(true);
                    else if (r.getResponseCode() != BillingClient.BillingResponseCode.USER_CANCELED) listener.changed("failed");
                })).build();
    }

    /** The last answer from Google Play, so the school also opens without internet. */
    boolean full() { return kept.getBoolean("full", false); }

    /** Asks Google Play again what was bought and what the prices are. */
    void refresh(boolean asked) {
        connect(() -> { purchases(asked); prices(); }, () -> { if (asked) listener.changed("offline"); });
    }

    private void connect(Runnable then, Runnable failed) {
        if (client.isReady()) { then.run(); return; }
        if (connecting) return;
        connecting = true;
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                ui(() -> { connecting = false; if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) then.run(); else failed.run(); });
            }
            @Override public void onBillingServiceDisconnected() { ui(() -> connecting = false); }
        });
    }

    private void purchases(boolean asked) {
        List<Purchase> all = new ArrayList<>();
        query(BillingClient.ProductType.SUBS, all, () -> query(BillingClient.ProductType.INAPP, all, () -> {
            boolean own = false;
            for (Purchase p : all) own |= bought(p);
            set(own);
            listener.changed(asked ? own ? "bought" : "none" : "");
        }, asked), asked);
    }

    // When Google Play cannot answer, the last answer stays.
    private void query(String type, List<Purchase> into, Runnable next, boolean asked) {
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(type).build(), (r, list) -> ui(() -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { if (asked) listener.changed("offline"); return; }
            into.addAll(list);
            next.run();
        }));
    }

    private void accept(List<Purchase> list) {
        boolean own = false, waiting = false;
        for (Purchase p : list) { own |= bought(p); waiting |= p.getPurchaseState() == Purchase.PurchaseState.PENDING; }
        if (own) set(true);
        listener.changed(own ? "bought" : waiting ? "waiting" : "failed");
    }

    /** Google gives the money back if a purchase is not confirmed within three days. */
    private boolean bought(Purchase p) {
        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) return false;
        if (!p.getProducts().contains(YEAR) && !p.getProducts().contains(LIFE)) return false;
        if (!p.isAcknowledged()) client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
        return true;
    }

    private void set(boolean full) { kept.edit().putBoolean("full", full).apply(); }

    private void prices() {
        if (!details.isEmpty()) return;
        price(YEAR, BillingClient.ProductType.SUBS, () -> price(LIFE, BillingClient.ProductType.INAPP, () -> { if (!details.isEmpty()) listener.changed(""); }));
    }

    private void price(String id, String type, Runnable next) {
        QueryProductDetailsParams q = QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(type).build())).build();
        client.queryProductDetailsAsync(q, (r, found) -> ui(() -> {
            for (ProductDetails d : found.getProductDetailsList()) details.put(d.getProductId(), d);
            next.run();
        }));
    }

    /** The offers with the price in the buyer's own money, or null before Google Play has answered. */
    JSONArray offers() {
        if (details.isEmpty()) return null;
        JSONArray out = new JSONArray();
        for (ProductDetails d : details.values()) {
            String price = price(d);
            try { if (price != null) out.put(new JSONObject().put("id", d.getProductId()).put("price", price).put("year", d.getProductId().equals(YEAR))); } catch (JSONException ignored) { }
        }
        return out;
    }

    private static String price(ProductDetails d) {
        if (d.getOneTimePurchaseOfferDetails() != null) return d.getOneTimePurchaseOfferDetails().getFormattedPrice();
        ProductDetails.SubscriptionOfferDetails plan = plan(d);
        if (plan == null) return null;
        List<ProductDetails.PricingPhase> phases = plan.getPricingPhases().getPricingPhaseList();
        return phases.get(phases.size() - 1).getFormattedPrice();
    }

    // The plain yearly plan, without a trial, because the page does not describe trials.
    private static ProductDetails.SubscriptionOfferDetails plan(ProductDetails d) {
        if (d.getSubscriptionOfferDetails() == null) return null;
        for (ProductDetails.SubscriptionOfferDetails o : d.getSubscriptionOfferDetails()) if (o.getOfferId() == null) return o;
        return null;
    }

    void buy(String id) {
        ProductDetails d = details.get(id);
        if (d == null) { refresh(true); return; }
        BillingFlowParams.ProductDetailsParams.Builder item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d);
        ProductDetails.SubscriptionOfferDetails plan = plan(d);
        if (plan != null) item.setOfferToken(plan.getOfferToken());
        BillingResult r = client.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(item.build())).build());
        if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) listener.changed("failed");
    }

    void close() { client.endConnection(); }

    private void ui(Runnable r) { activity.runOnUiThread(r); }
}
