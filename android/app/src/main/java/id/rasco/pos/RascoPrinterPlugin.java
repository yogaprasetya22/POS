package id.rasco.pos;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.IOException;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Cetak langsung ke printer thermal Bluetooth (Classic SPP) tanpa RawBT.
 * Sambungan disimpan dan dipakai ulang; bila putus, disambung ulang otomatis sekali.
 */
@CapacitorPlugin(
    name = "RascoPrinter",
    permissions = {
        @Permission(alias = "bluetooth", strings = { Manifest.permission.BLUETOOTH_CONNECT }),
        @Permission(alias = "legacy", strings = { Manifest.permission.BLUETOOTH, Manifest.permission.BLUETOOTH_ADMIN })
    }
)
public class RascoPrinterPlugin extends Plugin {
    private static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    // satu sambungan per printer (kasir & dapur bisa beda printer)
    private final Map<String, BluetoothSocket> sockets = new HashMap<>();

    private String alias() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? "bluetooth" : "legacy";
    }

    private boolean ensurePermission(PluginCall call, String callback) {
        if (getPermissionState(alias()) == PermissionState.GRANTED) return true;
        requestPermissionForAlias(alias(), call, callback);
        return false;
    }

    @PermissionCallback
    private void listAfterPermission(PluginCall call) {
        if (getPermissionState(alias()) != PermissionState.GRANTED) { call.reject("Izin Bluetooth ditolak. Izinkan di Pengaturan HP → Aplikasi → Rasco POS."); return; }
        listPaired(call);
    }

    @PermissionCallback
    private void printAfterPermission(PluginCall call) {
        if (getPermissionState(alias()) != PermissionState.GRANTED) { call.reject("Izin Bluetooth ditolak. Izinkan di Pengaturan HP → Aplikasi → Rasco POS."); return; }
        print(call);
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void listPaired(PluginCall call) {
        if (!ensurePermission(call, "listAfterPermission")) return;
        BluetoothAdapter a = BluetoothAdapter.getDefaultAdapter();
        if (a == null) { call.reject("HP ini tidak punya Bluetooth."); return; }
        if (!a.isEnabled()) { call.reject("Bluetooth HP mati. Nyalakan Bluetooth dulu."); return; }
        JSArray list = new JSArray();
        for (BluetoothDevice d : a.getBondedDevices()) {
            JSObject o = new JSObject();
            o.put("name", d.getName() == null ? d.getAddress() : d.getName());
            o.put("address", d.getAddress());
            o.put("printer", d.getBluetoothClass() != null && d.getBluetoothClass().getMajorDeviceClass() == 0x0600);
            list.put(o);
        }
        JSObject r = new JSObject();
        r.put("devices", list);
        call.resolve(r);
    }

    @SuppressLint("MissingPermission")
    private OutputStream connect(String address) throws IOException {
        BluetoothSocket open = sockets.get(address);
        if (open != null && open.isConnected()) return open.getOutputStream();
        closeQuietly(address);
        BluetoothAdapter a = BluetoothAdapter.getDefaultAdapter();
        if (a == null || !a.isEnabled()) throw new IOException("Bluetooth HP mati. Nyalakan Bluetooth dulu.");
        a.cancelDiscovery();
        BluetoothDevice d = a.getRemoteDevice(address);
        BluetoothSocket s;
        try {
            s = d.createRfcommSocketToServiceRecord(SPP);
            s.connect();
        } catch (IOException first) {
            // sebagian printer murah hanya menerima sambungan "insecure"
            s = d.createInsecureRfcommSocketToServiceRecord(SPP);
            s.connect();
        }
        sockets.put(address, s);
        return s.getOutputStream();
    }

    private void write(String address, byte[] data) throws IOException {
        OutputStream out = connect(address);
        for (int i = 0; i < data.length; i += 512) {
            out.write(data, i, Math.min(512, data.length - i));
            if (data.length > 2048) { try { Thread.sleep(15); } catch (InterruptedException ignored) { } }
        }
        out.flush();
    }

    @PluginMethod
    public void print(PluginCall call) {
        if (!ensurePermission(call, "printAfterPermission")) return;
        String address = call.getString("address");
        String b64 = call.getString("data");
        if (address == null || b64 == null) { call.reject("Printer belum dipilih."); return; }
        byte[] data = Base64.decode(b64, Base64.DEFAULT);
        io.execute(() -> {
            try {
                try {
                    write(address, data);
                } catch (IOException e) {
                    // sambungan lama putus (printer dimatikan/di luar jangkauan): sambung ulang sekali
                    closeQuietly(address);
                    write(address, data);
                }
                call.resolve();
            } catch (Exception e) {
                closeQuietly(address);
                call.reject("Printer tidak tersambung. Pastikan printer menyala, dekat, dan tidak sedang tersambung ke HP lain. (" + e.getMessage() + ")");
            }
        });
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        io.execute(() -> { closeAll(); call.resolve(); });
    }

    private void closeQuietly(String address) {
        BluetoothSocket s = sockets.remove(address);
        if (s != null) { try { s.close(); } catch (IOException ignored) { } }
    }

    private void closeAll() {
        for (BluetoothSocket s : sockets.values()) { try { s.close(); } catch (IOException ignored) { } }
        sockets.clear();
    }

    @Override
    protected void handleOnDestroy() {
        closeAll();
        io.shutdown();
    }
}
