package com.madeena.tex

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Context
import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel

/**
 * Native bridge for Bluetooth UHF RFID handheld readers.
 * Vendor SDKs (e.g. Chainway / Zebra) can hook directly into these channels
 * without changing the Flutter UI layer.
 */
class MainActivity : FlutterActivity() {
    private val cmdChannel = "com.madeena.tex/rfid_cmd"
    private val streamChannel = "com.madeena.tex/rfid_stream"

    private var eventSink: EventChannel.EventSink? = null
    private var connectedDeviceAddress: String? = null
    private var isScanning: Boolean = false
    private var txPowerDbm: Int = 26

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        EventChannel(flutterEngine.dartExecutor.binaryMessenger, streamChannel)
            .setStreamHandler(object : EventChannel.StreamHandler {
                override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
                    eventSink = events
                }

                override fun onCancel(arguments: Any?) {
                    eventSink = null
                }
            })

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, cmdChannel)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "listPairedReaders" -> {
                        try {
                            val btManager = getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
                            val adapter: BluetoothAdapter? = btManager?.adapter
                            if (adapter == null) {
                                result.success(emptyList<Map<String, String>>())
                                return@setMethodCallHandler
                            }
                            @Suppress("MissingPermission")
                            val devices = adapter.bondedDevices?.map { d ->
                                mapOf(
                                    "name" to (d.name ?: "Unknown Reader"),
                                    "address" to d.address,
                                )
                            } ?: emptyList()
                            result.success(devices)
                        } catch (e: SecurityException) {
                            result.error("BT_PERMISSION_DENIED", e.message, null)
                        }
                    }

                    "connect" -> {
                        val address = call.argument<String>("address")
                        if (address.isNullOrBlank()) {
                            result.error("INVALID_ARGS", "Bluetooth address is required", null)
                        } else {
                            connectedDeviceAddress = address
                            result.success(mapOf("connected" to true, "address" to address))
                        }
                    }

                    "disconnect" -> {
                        isScanning = false
                        connectedDeviceAddress = null
                        result.success(true)
                    }

                    "startInventory" -> {
                        if (connectedDeviceAddress == null) {
                            result.error("NOT_CONNECTED", "Connect an RFID reader first", null)
                        } else {
                            isScanning = true
                            result.success(true)
                        }
                    }

                    "stopInventory" -> {
                        isScanning = false
                        result.success(true)
                    }

                    "setPower" -> {
                        val power = call.argument<Int>("powerDbm") ?: 26
                        txPowerDbm = power.coerceIn(5, 30)
                        result.success(txPowerDbm)
                    }

                    "getStatus" -> {
                        result.success(
                            mapOf(
                                "connected" to (connectedDeviceAddress != null),
                                "address" to connectedDeviceAddress,
                                "scanning" to isScanning,
                                "powerDbm" to txPowerDbm,
                                "sdkVersion" to Build.VERSION.SDK_INT,
                            )
                        )
                    }

                    else -> result.notImplemented()
                }
            }
    }
}
