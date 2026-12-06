package io.github.manuthmethnidu.openwalley.preview;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(LedgerExport.class);
        registerPlugin(TouchFeedback.class);
        super.onCreate(state);
    }
}
