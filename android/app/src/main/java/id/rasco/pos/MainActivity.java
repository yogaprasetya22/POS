package id.rasco.pos;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RascoPrinterPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
