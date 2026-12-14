import UIKit
import Capacitor
import WidgetKit

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    if let url = launchOptions?[.url] as? URL {
      QalbWidgetBridgePlugin.storePendingDeepLink(url.absoluteString)
    }
    return true
  }

  func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    if url.scheme?.lowercased() == "qalb" {
      QalbWidgetBridgePlugin.dispatchDeepLinkToWebView(url.absoluteString)
    }
    return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
  }

  func applicationWillEnterForeground(_ application: UIApplication) {
    WidgetCenter.shared.reloadTimelines(ofKind: QalbWidgetConstants.widgetKind)
  }

  func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    return ApplicationDelegateProxy.shared.application(
      application,
      continue: userActivity,
      restorationHandler: restorationHandler
    )
  }
}
