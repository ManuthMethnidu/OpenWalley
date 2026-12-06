package io.github.manuthmethnidu.openwalley.preview;

import android.view.HapticFeedbackConstants;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TouchFeedback")
public class TouchFeedback extends Plugin {
    @PluginMethod
    public void tap(PluginCall call) {
        int effect = call.getBoolean("keypad", false)
            ? HapticFeedbackConstants.KEYBOARD_TAP
            : HapticFeedbackConstants.VIRTUAL_KEY;
        getActivity().runOnUiThread(() -> {
            boolean accepted = getBridge().getWebView().performHapticFeedback(effect);
            boolean enabled = Settings.System.getInt(getContext().getContentResolver(),
                Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) != 0;
            JSObject result = new JSObject();
            result.put("fallback", !accepted && enabled);
            call.resolve(result);
        });
    }
}
