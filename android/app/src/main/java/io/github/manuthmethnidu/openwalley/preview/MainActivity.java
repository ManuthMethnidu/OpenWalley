package io.github.manuthmethnidu.openwalley.preview;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(LedgerExport.class);
        registerPlugin(NativeAuth.class);
        registerPlugin(NativeSpeech.class);
        super.onCreate(state);
    }
}
