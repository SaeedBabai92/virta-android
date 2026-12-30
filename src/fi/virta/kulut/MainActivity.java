package fi.virta.kulut;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

@SuppressWarnings("deprecation")
public final class MainActivity extends Activity {
    private WebView web;
    private ExcelSave excel;
    private SyncBridge sync;
    private final WidgetBridge widget = new WidgetBridge();
    private ConnectivityManager connectivity;
    private boolean watching;
    private final ConnectivityManager.NetworkCallback observer = new ConnectivityManager.NetworkCallback(){
        @Override public void onCapabilitiesChanged(Network net, NetworkCapabilities caps){updateConnection();}
        @Override public void onLost(Network net){updateConnection();}
    };
    // Network callbacks can arrive on a worker thread. WebView updates run on the UI thread.
    private void updateConnection(){
        runOnUiThread(() -> {
            if (web == null || connectivity == null) return;
            Network network = connectivity.getActiveNetwork();
            NetworkCapabilities caps = network == null ? null : connectivity.getNetworkCapabilities(network);
            web.setNetworkAvailable(caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET));
        });
    }
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        widget.request(getIntent(), state != null);
        FrameLayout container = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(247,247,252));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        container.addView(web, new FrameLayout.LayoutParams(-1,-1));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            container.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets gaps = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(gaps.left, gaps.top, gaps.right, gaps.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(container);
        WebSettings settings = web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setGeolocationEnabled(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        CookieManager.getInstance().setAcceptCookie(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        excel = new ExcelSave(this);
        sync = new SyncBridge(this);
        web.setWebChromeClient(new android.webkit.WebChromeClient());
        web.setWebViewClient(new LocalClient(getAssets(), this::ready));
        connectivity = (ConnectivityManager)getSystemService(Context.CONNECTIVITY_SERVICE);
        updateConnection();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        web.loadUrl(LocalClient.HOME);
    }
    private void ready(){
        if (web != null) {
            excel.connect(web);
            sync.connect(web);
            widget.connect(web);
        }
        updateConnection();
    }
    @Override public void onBackPressed(){back();}
    private void back(){
        if(web==null)return;
        web.evaluateJavascript("window.virtaBack ? window.virtaBack() : false", result -> {
            if ("false".equals(result) && !isFinishing()) moveTaskToBack(true);
        });
    }
    @Override protected void onStart(){
        super.onStart();
        if(connectivity!=null&&!watching){
            connectivity.registerDefaultNetworkCallback(observer);
            watching=true;
        }
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        widget.request(intent, false);
    }
    @Override protected void onResume(){
        super.onResume();
        if(web!=null){
            web.onResume();
            widget.resume(web);
            updateConnection();
            web.evaluateJavascript("if(window.virtaResume) window.virtaResume()",null);
        }
    }
    @Override protected void onPause(){
        if(web!=null)web.onPause();
        super.onPause();
    }
    @Override protected void onStop(){
        if(watching){ connectivity.unregisterNetworkCallback(observer);watching=false; }
        super.onStop();
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        excel.result(requestCode,resultCode,data);
    }
    @Override protected void onDestroy(){
        widget.destroy();
        if (sync != null) sync.destroy();
        if(excel!=null)excel.destroy();
        if(web!=null){
            ((FrameLayout)web.getParent()).removeView(web);
            web.destroy();web=null;
        }
        super.onDestroy();
    }
}
