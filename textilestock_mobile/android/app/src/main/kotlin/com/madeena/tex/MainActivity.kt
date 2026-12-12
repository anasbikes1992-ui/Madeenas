package com.madeena.tex

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Context
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel

/**
 * Native bridge for Bluetooth UHF RFID handheld readers.
 *
 * No reader has been purchased yet (see archive/Grabber_RFID_Smart_Stock_Movement_DIY_Blueprint.md),
 * so [uhfAdapter] is [NotImplementedUhfAdapter]: it reports real paired Bluetooth
 * devices (useful for pairing diagnostics) but refuses to connect or scan, with
 * an explicit error, instead of pretending to succeed.
 *
 * Once hardware is chosen, implement [UhfReaderAdapter] against that vendor's
 * SDK (e.g. Chainway, Zebra) and swap it in as [uhfAdapter] below — the
 * MethodChannel/EventChannel wiring and the Flutter UI do not need to change.
 */
class MainActivity : FlutterActivity() {
    private val cmdChannel = "com.madeena.tex/rfid_cmd"
    private val streamChannel = "com.madeena.tex/rfid_stream"

    private val uhfAdapter: UhfReaderAdapter = NotImplementedUhfAdapter(this)

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        EventChannel(flutterEngine.dartExecutor.binaryMessenger, streamChannel)
            .setStreamHandler(object : EventChannel.StreamHandler {
                override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
                    uhfAdapter.eventSink = events
                }

                override fun onCancel(arguments: Any?) {
                    uhfAdapter.eventSink = null
                }
            })

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, cmdChannel)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "listPairedReaders" -> uhfAdapter.listPairedReaders(result)
                    "connect" -> uhfAdapter.connect(call.argument<String>("address"), result)
                    "disconnect" -> uhfAdapter.disconnect(result)
                    "startInventory" -> uhfAdapter.startInventory(result)
                    "stopInventory" -> uhfAdapter.stopInventory(result)
                    "setPower" -> uhfAdapter.setPower(call.argument<Int>("powerDbm") ?: 26, result)
                    "getStatus" -> uhfAdapter.getStatus(result)
                    else -> result.notImplemented()
                }
            }
    }
}

/**
 * Vendor-agnostic contract for a UHF Bluetooth handheld reader. Implement this
 * against a real vendor SDK once hardware is purchased; [MainActivity] only
 * depends on this interface, never on a concrete vendor class.
 */
interface UhfReaderAdapter {
    var eventSink: EventChannel.EventSink?

    fun listPairedReaders(result: MethodChannel.Result)
    fun connect(address: String?, result: MethodChannel.Result)
    fun disconnect(result: MethodChannel.Result)
    fun startInventory(result: MethodChannel.Result)
    fun stopInventory(result: MethodChannel.Result)
    fun setPower(powerDbm: Int, result: MethodChannel.Result)
    fun getStatus(result: MethodChannel.Result)
}

/**
 * Honest placeholder: lists real paired Bluetooth devices (plain Android API,
 * no vendor SDK needed) so pairing can be verified, but refuses every reader
 * operation with [ERROR_NOT_IMPLEMENTED] instead of faking success. Replace
 * with a real vendor adapter once a reader is purchased.
 */
class NotImplementedUhfAdapter(private val context: Context) : UhfReaderAdapter {
    override var eventSink: EventChannel.EventSink? = null

    override fun listPairedReaders(result: MethodChannel.Result) {
        try {
            val btManager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
            val adapter: BluetoothAdapter? = btManager?.adapter
            if (adapter == null) {
                result.success(emptyList<Map<String, String>>())
                return
            }
            @Suppress("MissingPermission")
            val devices = adapter.bondedDevices?.map { d ->
                mapOf("name" to (d.name ?: "Unknown Reader"), "address" to d.address)
            } ?: emptyList()
            result.success(devices)
        } catch (e: SecurityException) {
            result.error("BT_PERMISSION_DENIED", e.message, null)
        }
    }

    override fun connect(address: String?, result: MethodChannel.Result) =
        result.error(ERROR_NOT_IMPLEMENTED, NOT_IMPLEMENTED_MESSAGE, null)

    override fun disconnect(result: MethodChannel.Result) {
        // Always safe to report "disconnected" — nothing was ever connected.
        result.success(true)
    }

    override fun startInventory(result: MethodChannel.Result) =
        result.error(ERROR_NOT_IMPLEMENTED, NOT_IMPLEMENTED_MESSAGE, null)

    override fun stopInventory(result: MethodChannel.Result) = result.success(true)

    override fun setPower(powerDbm: Int, result: MethodChannel.Result) =
        result.error(ERROR_NOT_IMPLEMENTED, NOT_IMPLEMENTED_MESSAGE, null)

    override fun getStatus(result: MethodChannel.Result) {
        result.success(
            mapOf("connected" to false, "address" to null, "scanning" to false, "implemented" to false),
        )
    }

    companion object {
        const val ERROR_NOT_IMPLEMENTED = "NOT_IMPLEMENTED"
        const val NOT_IMPLEMENTED_MESSAGE =
            "UHF Bluetooth hardware integration is not yet implemented. " +
                "Purchase a reader and wire its vendor SDK into MainActivity.kt to enable this."
    }
}
