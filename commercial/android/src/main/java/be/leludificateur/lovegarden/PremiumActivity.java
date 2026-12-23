package be.leludificateur.lovegarden;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.*;
import com.android.billingclient.api.*;
import org.json.JSONObject;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.nio.charset.StandardCharsets;

public final class PremiumActivity extends Activity implements PurchasesUpdatedListener {
    static final String PRODUCT="lovegarden_premium";
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    BillingClient client;
    String account,plan,ticket;
    TextView status;
    Button buy;
    boolean syncing=false;
    interface Reply { void done(JSONObject data) throws Exception; }
    void request(JSONObject body,Reply reply){
        worker.execute(()->{
            try {
                URL url=new URL("https://europe-west1-"+BuildConfig.PROJECT+".cloudfunctions.net/playCheckout");
                HttpURLConnection c=(HttpURLConnection)url.openConnection();
                c.setConnectTimeout(12000);c.setReadTimeout(25000);
                c.setInstanceFollowRedirects(false);
                c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
                try(var os=c.getOutputStream()){os.write(body.toString().getBytes(StandardCharsets.UTF_8));}
                JSONObject result;
                try(var in=new java.io.BufferedReader(new java.io.InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
                    result=new JSONObject(in.readLine());
                }finally{c.disconnect();}
                runOnUiThread(()->{
                    if(isDestroyed()||isFinishing())return;
                    try{reply.done(result);}catch(Exception e){failure();}
                });
            }catch(Exception e){runOnUiThread(this::failure);}
        });
    }
    void failure(){status.setText("Vérification impossible. Relance la restauration depuis Mon couple. Si tu as déjà payé, ne rachète rien.");buy.setEnabled(false);}
    boolean ok(BillingResult r){return r.getResponseCode()==BillingClient.BillingResponseCode.OK;}
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        Uri uri=getIntent().getData();
        if(uri==null){
            startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://"+BuildConfig.PROJECT+".web.app/")));finish();return;
        }
        if(!"lovegarden".equals(uri.getScheme())||!"premium".equals(uri.getHost())||
           (ticket=uri.getQueryParameter("ticket"))==null||!ticket.matches("[a-f0-9]{64}")){finish();return;}
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(48,120,48,96);box.setBackgroundColor(0xfffaf7ed);
        TextView title=new TextView(this);title.setText("LoveGarden Premium");title.setTextSize(26);title.setTextColor(0xff263d33);box.addView(title);
        status=new TextView(this);status.setPadding(0,44,0,44);status.setTextSize(17);status.setText("Vérification auprès de Google Play…");box.addView(status);
        buy=new Button(this);buy.setEnabled(false);buy.setText("Continuer avec Google Play");box.addView(buy);
        Button back=new Button(this);back.setText("Retour au jardin");back.setOnClickListener(v->finish());box.addView(back);
        ScrollView scroll=new ScrollView(this);scroll.addView(box);setContentView(scroll);
        request(new JSONObject(Map.of("ticket",ticket)),data->{
            account=data.getString("account");plan=data.getString("plan");
            client=BillingClient.newBuilder(this).setListener(this).enableAutoServiceReconnection()
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()).build();
            client.startConnection(new BillingClientStateListener(){
                public void onBillingSetupFinished(BillingResult result){if(ok(result))restore();else failure();}
                public void onBillingServiceDisconnected(){status.setText("Connexion à Google Play interrompue. Réessaie depuis le jardin.");}
            });
        });
    }
    void restore(){
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
            (r,list)->{
                if(!ok(r)){failure();return;}
                for(Purchase p:list)if(p.getProducts().contains(PRODUCT)){verify(p);return;}
                if(plan.equals("restore")){status.setText("Aucun abonnement LoveGarden trouvé sur ce compte Google Play.");return;}
                offers();
            });
    }
    void offers(){
        var item=QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.SUBS).build();
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(item)).build(),
            (r,result)->{
                if(!ok(r)){failure();return;}
                for(ProductDetails product:result.getProductDetailsList()){
                    var offers=product.getSubscriptionOfferDetails();
                    if(offers==null)continue;
                    for(var offer:offers){
                        if(!plan.equals(offer.getBasePlanId())||offer.getOfferId()!=null)continue;
                        var phases=offer.getPricingPhases().getPricingPhaseList();
                        if(phases.size()!=1)continue;
                        var price=phases.get(0);
                        boolean monthly=plan.equals("monthly");
                        if(!(monthly?"P1M":"P1Y").equals(price.getBillingPeriod())||!"EUR".equals(price.getPriceCurrencyCode())
                            ||price.getPriceAmountMicros()!=(monthly?3990000L:39990000L))continue;
                        status.setText(price.getFormattedPrice()+(monthly?" par mois":" par an")+" pour deux. Renouvellement automatique jusqu’à résiliation dans Google Play.");
                        buy.setEnabled(true);
                        buy.setOnClickListener(v->{
                            buy.setEnabled(false);
                            request(new JSONObject(Map.of("ticket",ticket)),check->{
                                if(!account.equals(check.getString("account"))||!plan.equals(check.getString("plan"))){failure();return;}
                                var detail=BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product).setOfferToken(offer.getOfferToken()).build();
                                var params=BillingFlowParams.newBuilder().setObfuscatedAccountId(account).setProductDetailsParamsList(Collections.singletonList(detail)).build();
                                if(!ok(client.launchBillingFlow(this,params)))failure();
                            });
                        });
                        return;
                    }
                }
                status.setText("Offre indisponible sur ce compte Google Play.");
            });
    }
    public void onPurchasesUpdated(BillingResult r,List<Purchase> list){
        if(r.getResponseCode()==BillingClient.BillingResponseCode.USER_CANCELED){status.setText("Achat annulé.");return;}
        if(ok(r)&&list!=null)for(Purchase p:list)if(p.getProducts().contains(PRODUCT)){verify(p);return;}
        if(r.getResponseCode()==BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED)restore();else failure();
    }
    void verify(Purchase p){
        if(syncing)return;
        buy.setEnabled(false);
        if(p.getPurchaseState()!=Purchase.PurchaseState.PURCHASED){status.setText("Paiement en attente. Restaure l’achat après validation.");return;}
        if(p.getAccountIdentifiers()==null||!account.equals(p.getAccountIdentifiers().getObfuscatedAccountId())){
            status.setText("Cet achat est associé à un autre compte LoveGarden.");return;
        }
        syncing=true;status.setText("Validation de l’abonnement…");
        request(new JSONObject(Map.of("token",p.getPurchaseToken(),"account",account)),data->{
            status.setText(data.getBoolean("active")?"Premium actif. Retourne dans ton jardin.":"Abonnement inactif. Vérifie ton paiement dans Google Play.");
        });
    }
    @Override protected void onDestroy(){if(client!=null)client.endConnection();worker.shutdown();super.onDestroy();}
}
