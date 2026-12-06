package io.github.manuthmethnidu.openwalley.preview;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "LedgerExport")
public class LedgerExport extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType(call.getString("mimeType", "text/csv"));
        picker.putExtra(Intent.EXTRA_TITLE, call.getString("fileName", "openwalley-records.csv"));
        startActivityForResult(call, picker, "writeExport");
    }

    @ActivityCallback
    private void writeExport(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.resolve();
            return;
        }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (uri == null) {
            call.reject("No destination was returned.");
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new IOException("Could not open destination.");
            out.write(call.getString("content", "").getBytes(StandardCharsets.UTF_8));
        } catch (IOException | SecurityException e) {
            call.reject("Could not save the export.", e);
            return;
        }
        call.resolve();
    }
}
