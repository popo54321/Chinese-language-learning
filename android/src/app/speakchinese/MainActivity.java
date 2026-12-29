package app.speakchinese;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.Locale;

/** Shows the pages in docs/, which are packed inside the app, and never the internet. */
public class MainActivity extends Activity {
    /* Android sets this address aside for files inside an app. Never change it:
       the ticks are saved under it. */
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/";
    static final int SAVE = 1, LOAD = 2;

    WebView web;
    String copy; // the saved copy waiting for the person to choose where it goes
    ValueCallback<Uri[]> chosen;
    TextToSpeech voice;
    boolean voiceReady;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if ((getApplicationInfo().flags & 2) != 0) WebView.setWebContentsDebuggingEnabled(true); // test builds only
        web = new WebView(this);
        web.setBackgroundColor(0xffffb8a0);
        // Dark symbols on the light bars at the top and bottom (0x10 is the bottom bar).
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // reads the copy chosen in "Load a copy"
        s.setTextZoom(100);
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chooser());
        web.addJavascriptInterface(new Phone(), "Phone");
        setContentView(web);
        web.loadUrl(HOME);
    }

    class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            String path = url.getPath();
            if (!String.valueOf(url.getScheme()).startsWith("http")) return null; // pictures written inside the pages
            if (HOST.equals(url.getHost()) && path != null) {
                path = path.equals("/") ? "index.html" : path.substring(1);
                try {
                    return answer(200, "OK", type(path), getAssets().open("docs/" + path));
                } catch (IOException e) { /* not in the app */ }
            }
            return answer(404, "Not Found", "text/plain", new ByteArrayInputStream(new byte[0]));
        }

        // No @Override: the build uses the Android 6 library, which does not list this yet. Phones do.
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (HOST.equals(request.getUrl().getHost())) return false;
            try { // links on the credits page open in the browser
                startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
            } catch (ActivityNotFoundException e) { /* no browser on this phone */ }
            return true;
        }
    }

    static WebResourceResponse answer(int code, String word, String type, InputStream body) {
        return new WebResourceResponse(type, "utf-8", code, word, Collections.singletonMap("Cache-Control", "no-store"), body);
    }

    static String type(String path) {
        String end = path.substring(path.lastIndexOf('.') + 1);
        switch (end) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "txt": return "text/plain";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "woff2": return "font/woff2";
            default: return "application/octet-stream";
        }
    }

    /** What the pages can ask the phone to do. They call these as window.Phone. */
    class Phone {
        @JavascriptInterface
        public void save(final String name, final String text) {
            runOnUiThread(new Runnable() { public void run() {
                copy = text;
                Intent ask = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
                try {
                    startActivityForResult(ask, SAVE);
                } catch (ActivityNotFoundException e) { tell("saved", false); }
            } });
        }

        @JavascriptInterface
        public void speak(final String text, final boolean slow) {
            runOnUiThread(new Runnable() { public void run() { say(text, slow); } });
        }
    }

    /** Words without a recording use the phone's own Chinese voice, if it has one. */
    void say(final String text, final boolean slow) {
        if (voice == null) {
            voice = new TextToSpeech(this, new TextToSpeech.OnInitListener() { public void onInit(final int status) {
                runOnUiThread(new Runnable() { public void run() {
                    voiceReady = status == TextToSpeech.SUCCESS && voice != null;
                    if (voiceReady) {
                        voice.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            public void onStart(String id) { }
                            public void onDone(String id) { }
                            public void onError(String id) { tell("spoke", false); }
                        });
                        say(text, slow);
                    } else {
                        if (voice != null) voice.shutdown();
                        voice = null; // tried again at the next tap
                        tell("spoke", false);
                    }
                } });
            } });
            return;
        }
        if (!voiceReady) return; // still starting
        voice.setSpeechRate(slow ? 0.55f : 0.9f);
        if (voice.setLanguage(Locale.SIMPLIFIED_CHINESE) < TextToSpeech.LANG_AVAILABLE
            || voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, "word") != TextToSpeech.SUCCESS) tell("spoke", false);
    }

    void tell(final String what, final boolean ok) {
        runOnUiThread(new Runnable() { public void run() {
            web.evaluateJavascript("dispatchEvent(new CustomEvent('phone-" + what + "', { detail: " + ok + " }))", null);
        } });
    }

    class Chooser extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (chosen != null) chosen.onReceiveValue(null);
            chosen = callback;
            // Any kind of file, because many phones do not recognise a .json file and grey it out.
            Intent ask = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try {
                startActivityForResult(ask, LOAD);
            } catch (ActivityNotFoundException e) {
                chosen = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int job, int result, Intent data) {
        Uri file = result == RESULT_OK && data != null ? data.getData() : null;
        if (job == LOAD && chosen != null) {
            chosen.onReceiveValue(file == null ? null : new Uri[] { file });
            chosen = null;
        }
        if (job == SAVE && file != null) {
            boolean ok = false;
            if (copy != null) {
                try (OutputStream out = getContentResolver().openOutputStream(file, "wt")) {
                    out.write(copy.getBytes("UTF-8"));
                    ok = true;
                } catch (Exception e) { /* told below */ }
            }
            tell("saved", ok);
        }
        if (job == SAVE) copy = null;
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (voice != null) voice.shutdown();
        web.destroy();
        super.onDestroy();
    }
}
