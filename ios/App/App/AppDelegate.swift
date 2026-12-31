import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

import StoreKit

class ArcadeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ArcadeShop())
    }
}

@objc(ArcadeShop)
final class ArcadeShop: CAPPlugin, CAPBridgedPlugin {
    let identifier = "ArcadeShop"
    let jsName = "ArcadeShop"
    let pluginMethods: [CAPPluginMethod] = ["state", "purchase", "restore"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    private let sku = "com.kokilux.looparcade.allthemes"
    private var updates: Task<Void, Never>?

    override func load() {
        updates = Task { [weak self] in
            for await event in StoreKit.Transaction.updates {
                guard let self else { return }
                guard case .verified(let transaction) = event, transaction.productID == self.sku else { continue }
                await MainActor.run { self.notifyListeners("changed", data: [:]) }
                await transaction.finish()
            }
        }
    }
    deinit { updates?.cancel() }

    private func entitled() async -> Bool {
        for await event in StoreKit.Transaction.currentEntitlements {
            if case .verified(let t) = event, t.productID == sku, t.revocationDate == nil { return true }
        }
        return false
    }
    @objc func state(_ call: CAPPluginCall) {
        Task {
            var result: [String: Any] = ["unlocked": await entitled()]
            if call.getBool("catalog") == true,
               let product = try? await Product.products(for: [sku]).first {
                result["price"] = product.displayPrice
            }
            call.resolve(result)
        }
    }
    @objc func purchase(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                if await entitled() { call.resolve(["unlocked": true]); return }
                guard let product = try await Product.products(for: [sku]).first,
                      product.type == .nonConsumable else { call.reject("Unavailable"); return }
                switch try await product.purchase() {
                case .success(.verified(let t)) where t.productID == sku && t.revocationDate == nil:
                    call.resolve(["unlocked": true])
                    await t.finish()
                case .pending: call.resolve(["unlocked": false, "status": "pending"])
                case .userCancelled: call.resolve(["unlocked": false, "status": "cancelled"])
                default: call.reject("Not verified")
                }
            } catch { call.reject("Purchase failed") }
        }
    }
    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                call.resolve(["unlocked": await entitled()])
            } catch { call.reject("Restore failed") }
        }
    }
}
