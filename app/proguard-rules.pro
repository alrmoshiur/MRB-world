# Keep the JavaScript bridge methods callable from the WebView.
-keepclassmembers class com.mrb.world.MainActivity$GameBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
