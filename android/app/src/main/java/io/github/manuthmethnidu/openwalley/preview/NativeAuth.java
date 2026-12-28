package io.github.manuthmethnidu.openwalley.preview;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeAuth")
public class NativeAuth extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String raw = call.getString("url", "");
        if (!raw.startsWith("https://openwalley.mteck.tech/")) {
            call.reject("Unsupported sign-in address.");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(raw));
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            getContext().startActivity(intent);
            call.resolve();
        } catch (RuntimeException err) {
            call.reject("Could not open browser for sign-in.", err);
        }
    }
}
