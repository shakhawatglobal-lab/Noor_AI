import Foundation
import Capacitor
import WidgetKit

enum QalbWidgetConstants {
  static let appGroupId = "group.com.qalb.companion.shared"
  static let storageKey = "qalb_prayer_widget_payload_v1"
  static let fallbackFileName = "prayer-widget.json"
  static let widgetKind = "QalbPrayerTimesWidget"
}

@objc(QalbWidgetBridgePlugin)
public class QalbWidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
  public let identifier = "QalbWidgetBridgePlugin"
  public let jsName = "QalbWidgetBridge"
  public let pluginMethods: [CAPPluginMethod] = [
    CAPPluginMethod(name: "syncPrayerData", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "reloadTimelines", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "consumePendingDeepLink", returnType: CAPPluginReturnPromise),
  ]

  private static weak var activeBridge: CAPBridgeProtocol?
  private static var pendingDeepLinkUrl: String?
  private static let lock = NSLock()

  public override func load() {
    super.load()
    QalbWidgetBridgePlugin.lock.lock()
    QalbWidgetBridgePlugin.activeBridge = self.bridge
    let pending = QalbWidgetBridgePlugin.pendingDeepLinkUrl
    QalbWidgetBridgePlugin.lock.unlock()

    if let pending {
      Self.emitDeepLinkEvent(pending)
    }
  }

  static func storePendingDeepLink(_ urlString: String) {
    lock.lock()
    pendingDeepLinkUrl = urlString
    lock.unlock()
  }

  static func dispatchDeepLinkToWebView(_ urlString: String) {
    storePendingDeepLink(urlString)
    emitDeepLinkEvent(urlString)
  }

  private static func emitDeepLinkEvent(_ urlString: String) {
    DispatchQueue.main.async {
      guard let bridge = activeBridge else { return }
      let escaped = urlString
        .replacingOccurrences(of: "\\", with: "\\\\")
        .replacingOccurrences(of: "\"", with: "\\\"")
      let js = "window.dispatchEvent(new CustomEvent('qalb:deep-link', { detail: { url: \"\(escaped)\" } }));"
      bridge.eval(js: js)
    }
  }

  @objc func syncPrayerData(_ call: CAPPluginCall) {
    guard let payloadJson = call.getString("payloadJson"), !payloadJson.isEmpty else {
      call.reject("Missing prayer widget payloadJson")
      return
    }
    let key = call.getString("key") ?? QalbWidgetConstants.storageKey

    guard let sharedDefaults = UserDefaults(suiteName: QalbWidgetConstants.appGroupId) else {
      call.reject("App Group \(QalbWidgetConstants.appGroupId) is not configured in capabilities.")
      return
    }

    sharedDefaults.set(payloadJson, forKey: key)
    sharedDefaults.synchronize()

    if let containerUrl = FileManager.default.containerURL(
      forSecurityApplicationGroupIdentifier: QalbWidgetConstants.appGroupId
    ) {
      let fileUrl = containerUrl.appendingPathComponent(QalbWidgetConstants.fallbackFileName)
      try? payloadJson.data(using: .utf8)?.write(to: fileUrl, options: [.atomic])
    }

    WidgetCenter.shared.reloadTimelines(ofKind: QalbWidgetConstants.widgetKind)
    WidgetCenter.shared.reloadAllTimelines()

    let formatter = ISO8601DateFormatter()
    call.resolve([
      "ok": true,
      "platform": "ios",
      "syncedAt": formatter.string(from: Date()),
    ])
  }

  @objc func reloadTimelines(_ call: CAPPluginCall) {
    WidgetCenter.shared.reloadTimelines(ofKind: QalbWidgetConstants.widgetKind)
    WidgetCenter.shared.reloadAllTimelines()
    call.resolve(["ok": true])
  }

  @objc func consumePendingDeepLink(_ call: CAPPluginCall) {
    Self.lock.lock()
    let pending = Self.pendingDeepLinkUrl
    Self.pendingDeepLinkUrl = nil
    Self.lock.unlock()
    call.resolve(["url": pending as Any])
  }
}
