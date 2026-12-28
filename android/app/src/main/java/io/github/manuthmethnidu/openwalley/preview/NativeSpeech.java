package io.github.manuthmethnidu.openwalley.preview;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Locale;

@CapacitorPlugin(name = "NativeSpeech")
public class NativeSpeech extends Plugin {
    @PluginMethod
    public void listen(PluginCall call) {
        String prompt = call.getString("prompt", "Say e.g. coffee 650 cash");
        String lang = call.getString("language", Locale.getDefault().toLanguageTag());
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, prompt);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try {
            startActivityForResult(call, intent, "handleSpeechResult");
        } catch (ActivityNotFoundException err) {
            call.reject("No speech recognition service is installed on this device.", err);
        }
    }

    @ActivityCallback
    private void handleSpeechResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject payload = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK) {
            payload.put("text", "");
            payload.put("cancelled", true);
            call.resolve(payload);
            return;
        }
        Intent data = result.getData();
        ArrayList<String> matches = data == null ? null : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        String text = matches != null && !matches.isEmpty() && matches.get(0) != null ? matches.get(0).trim() : "";
        payload.put("text", text);
        payload.put("cancelled", false);
        call.resolve(payload);
    }
}
