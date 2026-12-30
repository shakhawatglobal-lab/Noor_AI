package com.qalb.companion

import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.IntentSender
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.content.pm.PackageInfoCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallState
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import org.json.JSONObject

@CapacitorPlugin(name = "QalbAppUpdate")
class QalbAppUpdatePlugin : Plugin() {

    companion object {
        private const val REQUEST_CODE_APP_UPDATE = 9412
        private const val PLAY_STORE_PACKAGE = "com.android.vending"
        private const val UPDATE_STATE_EVENT = "qalb:play-update-state"
    }

    private var appUpdateManager: AppUpdateManager? = null
    private var installListenerRegistered = false
    private var activeFlowInFlight = false

    private val installStateListener = InstallStateUpdatedListener { state: InstallState ->
        val statusName = mapInstallStatus(state.installStatus())
        val payload = JSONObject().apply {
            put("status", statusName)
            put("installStatus", state.installStatus())
            put("bytesDownloaded", state.bytesDownloaded())
            put("totalBytesToDownload", state.totalBytesToDownload())
            put("errorCode", state.installErrorCode())
            put("downloaded", state.installStatus() == InstallStatus.DOWNLOADED)
            put("cancelled", state.installStatus() == InstallStatus.CANCELED)
            put("failed", state.installStatus() == InstallStatus.FAILED)
        }
        if (
            state.installStatus() == InstallStatus.DOWNLOADED ||
            state.installStatus() == InstallStatus.INSTALLED ||
            state.installStatus() == InstallStatus.CANCELED ||
            state.installStatus() == InstallStatus.FAILED
        ) {
            activeFlowInFlight = false
        }
        emitUpdateStateEvent(payload)
    }

    private fun getManager(): AppUpdateManager {
        val existing = appUpdateManager
        if (existing != null) return existing
        val created = AppUpdateManagerFactory.create(context.applicationContext)
        appUpdateManager = created
        return created
    }

    private fun registerListenerIfNeeded(manager: AppUpdateManager) {
        if (!installListenerRegistered) {
            manager.registerListener(installStateListener)
            installListenerRegistered = true
        }
    }

    private fun unregisterListenerIfNeeded() {
        if (installListenerRegistered) {
            try {
                appUpdateManager?.unregisterListener(installStateListener)
            } catch (_: Exception) {
                // Ignore unregister issues during teardown
            }
            installListenerRegistered = false
        }
    }

    private fun emitUpdateStateEvent(detail: JSONObject) {
        val serialized = detail.toString()
        val script = "window.dispatchEvent(new CustomEvent('$UPDATE_STATE_EVENT', { detail: $serialized }));"
        val currentActivity = activity
        if (currentActivity != null) {
            currentActivity.runOnUiThread {
                bridge?.eval(script, null)
            }
        } else {
            bridge?.eval(script, null)
        }
    }

    private data class InstalledVersionInfo(
        val packageName: String,
        val versionCode: Long,
        val versionName: String
    )

    private fun readInstalledVersion(): InstalledVersionInfo {
        val pkgName = context.packageName
        return try {
            val pm = context.packageManager
            val packageInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(pkgName, PackageManager.PackageInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(pkgName, 0)
            }
            val code = PackageInfoCompat.getLongVersionCode(packageInfo)
            val name = packageInfo.versionName ?: "3.0.2"
            InstalledVersionInfo(pkgName, code, name)
        } catch (_: Exception) {
            InstalledVersionInfo(pkgName, 3L, "3.0.2")
        }
    }

    private fun mapInstallStatus(code: Int): String {
        return when (code) {
            InstallStatus.PENDING -> "pending"
            InstallStatus.DOWNLOADING -> "downloading"
            InstallStatus.DOWNLOADED -> "downloaded"
            InstallStatus.INSTALLING -> "installing"
            InstallStatus.INSTALLED -> "installed"
            InstallStatus.FAILED -> "failed"
            InstallStatus.CANCELED -> "canceled"
            else -> "unknown"
        }
    }

    private fun buildUnavailableResult(
        installed: InstalledVersionInfo,
        reason: String
    ): JSObject {
        return JSObject().apply {
            put("available", false)
            put("inProgress", false)
            put("downloaded", false)
            put("packageName", installed.packageName)
            put("currentVersionCode", installed.versionCode)
            put("currentVersionName", installed.versionName)
            put("availableVersionCode", JSONObject.NULL)
            put("flexibleAllowed", false)
            put("immediateAllowed", false)
            put("updatePriority", 0)
            put("stalenessDays", JSONObject.NULL)
            put("installStatus", InstallStatus.UNKNOWN)
            put("installStatusLabel", "unknown")
            put("source", "unavailable")
            put("reason", reason)
        }
    }

    private fun buildInfoResult(
        installed: InstalledVersionInfo,
        info: AppUpdateInfo
    ): JSObject {
        val availability = info.updateAvailability()
        val candidateCode = info.availableVersionCode().toLong()
        val isStrictlyNewer = candidateCode > installed.versionCode
        val isUpdateAvailable =
            availability == UpdateAvailability.UPDATE_AVAILABLE && isStrictlyNewer
        val isInProgress =
            availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
        val isDownloaded = info.installStatus() == InstallStatus.DOWNLOADED
        val flexibleAllowed =
            (isUpdateAvailable || isInProgress) && info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)
        val immediateAllowed =
            (isUpdateAvailable || isInProgress) && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)

        val reason = when {
            isDownloaded -> "downloaded"
            isInProgress -> "in_progress"
            isUpdateAvailable -> "update_available"
            availability == UpdateAvailability.UPDATE_AVAILABLE && !isStrictlyNewer -> "not_newer"
            availability == UpdateAvailability.UPDATE_NOT_AVAILABLE -> "up_to_date"
            else -> "unavailable"
        }

        return JSObject().apply {
            put("available", isUpdateAvailable)
            put("inProgress", isInProgress)
            put("downloaded", isDownloaded)
            put("packageName", installed.packageName)
            put("currentVersionCode", installed.versionCode)
            put("currentVersionName", installed.versionName)
            if (isUpdateAvailable || isInProgress || isDownloaded) {
                put("availableVersionCode", candidateCode)
            } else {
                put("availableVersionCode", JSONObject.NULL)
            }
            put("flexibleAllowed", flexibleAllowed)
            put("immediateAllowed", immediateAllowed)
            put("updatePriority", info.updatePriority())
            val staleness = info.clientVersionStalenessDays()
            if (staleness != null) {
                put("stalenessDays", staleness)
            } else {
                put("stalenessDays", JSONObject.NULL)
            }
            put("installStatus", info.installStatus())
            put("installStatusLabel", mapInstallStatus(info.installStatus()))
            put("source", "play_core")
            put("reason", reason)
        }
    }

    override fun handleOnResume() {
        super.handleOnResume()
        val installed = readInstalledVersion()
        val manager = appUpdateManager
        if (manager == null) {
            emitUpdateStateEvent(
                JSONObject().apply {
                    put("status", "resumed")
                    put("installStatus", InstallStatus.UNKNOWN)
                    put("installedVersionCode", installed.versionCode)
                    put("installedVersionName", installed.versionName)
                    put("downloaded", false)
                    put("cancelled", false)
                    put("failed", false)
                }
            )
            return
        }
        try {
            manager.appUpdateInfo
                .addOnSuccessListener { info ->
                    val status = info.installStatus()
                    if (status == InstallStatus.DOWNLOADED) {
                        activeFlowInFlight = false
                        emitUpdateStateEvent(
                            JSONObject().apply {
                                put("status", "downloaded")
                                put("installStatus", status)
                                put("installedVersionCode", installed.versionCode)
                                put("installedVersionName", installed.versionName)
                                put("downloaded", true)
                                put("cancelled", false)
                                put("failed", false)
                            }
                        )
                    } else if (
                        activeFlowInFlight &&
                        info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE &&
                        info.availableVersionCode().toLong() > installed.versionCode &&
                        status != InstallStatus.DOWNLOADING &&
                        status != InstallStatus.PENDING &&
                        status != InstallStatus.INSTALLING
                    ) {
                        activeFlowInFlight = false
                        emitUpdateStateEvent(
                            JSONObject().apply {
                                put("status", "canceled")
                                put("installStatus", InstallStatus.CANCELED)
                                put("installedVersionCode", installed.versionCode)
                                put("installedVersionName", installed.versionName)
                                put("downloaded", false)
                                put("cancelled", true)
                                put("failed", false)
                            }
                        )
                    } else {
                        if (
                            activeFlowInFlight &&
                            (info.updateAvailability() == UpdateAvailability.UPDATE_NOT_AVAILABLE ||
                                info.availableVersionCode().toLong() <= installed.versionCode)
                        ) {
                            activeFlowInFlight = false
                        }
                        emitUpdateStateEvent(
                            JSONObject().apply {
                                put("status", "resumed")
                                put("installStatus", status)
                                put("installedVersionCode", installed.versionCode)
                                put("installedVersionName", installed.versionName)
                                put("downloaded", false)
                                put("cancelled", false)
                                put("failed", false)
                            }
                        )
                    }
                }
                .addOnFailureListener {
                    activeFlowInFlight = false
                    emitUpdateStateEvent(
                        JSONObject().apply {
                            put("status", "resumed")
                            put("installStatus", InstallStatus.UNKNOWN)
                            put("installedVersionCode", installed.versionCode)
                            put("installedVersionName", installed.versionName)
                            put("downloaded", false)
                            put("cancelled", false)
                            put("failed", false)
                        }
                    )
                }
        } catch (_: Exception) {
            // Gracefully ignore resume check errors when Play Store is unavailable
            activeFlowInFlight = false
        }
    }

    override fun handleOnDestroy() {
        unregisterListenerIfNeeded()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun getInstalledAppVersion(call: PluginCall) {
        val installed = readInstalledVersion()
        val ret = JSObject().apply {
            put("packageName", installed.packageName)
            put("versionCode", installed.versionCode)
            put("versionName", installed.versionName)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun checkPlayStoreUpdate(call: PluginCall) {
        val installed = readInstalledVersion()
        try {
            val manager = getManager()
            manager.appUpdateInfo
                .addOnSuccessListener { info ->
                    call.resolve(buildInfoResult(installed, info))
                }
                .addOnFailureListener { err ->
                    val reason = err.message ?: "play_store_unavailable"
                    call.resolve(buildUnavailableResult(installed, reason))
                }
        } catch (err: Exception) {
            val reason = err.message ?: "play_store_unavailable"
            call.resolve(buildUnavailableResult(installed, reason))
        }
    }

    @PluginMethod
    fun startInAppUpdate(call: PluginCall) {
        val requestedMode = (call.getString("mode") ?: "flexible").lowercase()
        val allowFlexibleFallback = call.getBoolean("allowFlexibleFallback", true) ?: true
        val preferredType = if (requestedMode == "immediate") {
            AppUpdateType.IMMEDIATE
        } else {
            AppUpdateType.FLEXIBLE
        }
        val currentActivity = activity
        if (currentActivity == null || currentActivity.isFinishing) {
            call.resolve(
                JSObject().apply {
                    put("started", false)
                    put("cancelled", false)
                    put("fallbackToStore", true)
                    put("reason", "activity_unavailable")
                }
            )
            return
        }

        val installed = readInstalledVersion()
        try {
            val manager = getManager()
            manager.appUpdateInfo
                .addOnSuccessListener { info ->
                    val availability = info.updateAvailability()
                    val candidateCode = info.availableVersionCode().toLong()
                    val validUpgrade =
                        (availability == UpdateAvailability.UPDATE_AVAILABLE && candidateCode > installed.versionCode) ||
                        availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS

                    if (!validUpgrade) {
                        call.resolve(
                            JSObject().apply {
                                put("started", false)
                                put("cancelled", false)
                                put("fallbackToStore", false)
                                put("reason", "no_newer_update")
                            }
                        )
                        return@addOnSuccessListener
                    }

                    val chosenType = when {
                        info.isUpdateTypeAllowed(preferredType) -> preferredType
                        preferredType == AppUpdateType.IMMEDIATE && !allowFlexibleFallback -> null
                        info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) -> AppUpdateType.FLEXIBLE
                        info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) -> AppUpdateType.IMMEDIATE
                        else -> null
                    }

                    if (chosenType == null) {
                        call.resolve(
                            JSObject().apply {
                                put("started", false)
                                put("cancelled", false)
                                put("fallbackToStore", true)
                                put(
                                    "reason",
                                    if (preferredType == AppUpdateType.IMMEDIATE && !allowFlexibleFallback) {
                                        "immediate_not_allowed"
                                    } else {
                                        "update_type_not_allowed"
                                    }
                                )
                            }
                        )
                        return@addOnSuccessListener
                    }

                    if (chosenType == AppUpdateType.FLEXIBLE) {
                        registerListenerIfNeeded(manager)
                    }

                    val options = AppUpdateOptions.newBuilder(chosenType)
                        .setAllowAssetPackDeletion(false)
                        .build()

                    currentActivity.runOnUiThread {
                        try {
                            activeFlowInFlight = true
                            val launched = manager.startUpdateFlowForResult(
                                info,
                                currentActivity,
                                options,
                                REQUEST_CODE_APP_UPDATE
                            )
                            if (!launched) {
                                activeFlowInFlight = false
                            }
                            call.resolve(
                                JSObject().apply {
                                    put("started", launched)
                                    put("cancelled", false)
                                    put("fallbackToStore", !launched)
                                    put(
                                        "mode",
                                        if (chosenType == AppUpdateType.IMMEDIATE) "immediate" else "flexible"
                                    )
                                    put("reason", if (launched) "launched" else "launch_declined")
                                }
                            )
                        } catch (sendErr: IntentSender.SendIntentException) {
                            activeFlowInFlight = false
                            call.resolve(
                                JSObject().apply {
                                    put("started", false)
                                    put("cancelled", false)
                                    put("fallbackToStore", true)
                                    put("reason", sendErr.message ?: "send_intent_failed")
                                }
                            )
                        } catch (err: Exception) {
                            activeFlowInFlight = false
                            call.resolve(
                                JSObject().apply {
                                    put("started", false)
                                    put("cancelled", false)
                                    put("fallbackToStore", true)
                                    put("reason", err.message ?: "update_flow_failed")
                                }
                            )
                        }
                    }
                }
                .addOnFailureListener { err ->
                    call.resolve(
                        JSObject().apply {
                            put("started", false)
                            put("cancelled", false)
                            put("fallbackToStore", true)
                            put("reason", err.message ?: "play_store_unavailable")
                        }
                    )
                }
        } catch (err: Exception) {
            call.resolve(
                JSObject().apply {
                    put("started", false)
                    put("cancelled", false)
                    put("fallbackToStore", true)
                    put("reason", err.message ?: "play_store_unavailable")
                }
            )
        }
    }

    @PluginMethod
    fun completeFlexibleUpdate(call: PluginCall) {
        try {
            val manager = getManager()
            manager.appUpdateInfo
                .addOnSuccessListener { info ->
                    if (info.installStatus() != InstallStatus.DOWNLOADED) {
                        call.resolve(
                            JSObject().apply {
                                put("completed", false)
                                put("reason", "not_downloaded")
                            }
                        )
                        return@addOnSuccessListener
                    }
                    manager.completeUpdate()
                        .addOnSuccessListener {
                            call.resolve(
                                JSObject().apply {
                                    put("completed", true)
                                    put("reason", "completing")
                                }
                            )
                        }
                        .addOnFailureListener { err ->
                            call.resolve(
                                JSObject().apply {
                                    put("completed", false)
                                    put("reason", err.message ?: "complete_failed")
                                }
                            )
                        }
                }
                .addOnFailureListener { err ->
                    call.resolve(
                        JSObject().apply {
                            put("completed", false)
                            put("reason", err.message ?: "play_store_unavailable")
                        }
                    )
                }
        } catch (err: Exception) {
            call.resolve(
                JSObject().apply {
                    put("completed", false)
                    put("reason", err.message ?: "complete_failed")
                }
            )
        }
    }

    @PluginMethod
    fun openPlayStoreListing(call: PluginCall) {
        val packageName = context.packageName
        val marketIntent = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$packageName")).apply {
            setPackage(PLAY_STORE_PACKAGE)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val webIntent = Intent(
            Intent.ACTION_VIEW,
            Uri.parse("https://play.google.com/store/apps/details?id=$packageName")
        ).apply {
            addCategory(Intent.CATEGORY_BROWSABLE)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }

        val currentActivity = activity
        try {
            (currentActivity ?: context).startActivity(marketIntent)
            call.resolve(
                JSObject().apply {
                    put("ok", true)
                    put("method", "play_store_app")
                }
            )
            return
        } catch (_: ActivityNotFoundException) {
            // Fall through to browser listing
        } catch (_: Exception) {
            // Fall through to browser listing
        }

        try {
            (currentActivity ?: context).startActivity(webIntent)
            call.resolve(
                JSObject().apply {
                    put("ok", true)
                    put("method", "browser")
                }
            )
        } catch (err: Exception) {
            call.resolve(
                JSObject().apply {
                    put("ok", false)
                    put("method", "unavailable")
                    put("reason", err.message ?: "store_unavailable")
                }
            )
        }
    }
}
