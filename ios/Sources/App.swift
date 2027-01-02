import AppIntents
import UIKit

@main
final class App: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        if (o?[.shortcutItem] as? UIApplicationShortcutItem)?.type == "cam" || (o?[.url] as? URL)?.scheme == "chupian" { Web.pending = true }
        try? AVSetup.sound()
        let w = UIWindow(frame: UIScreen.main.bounds); w.rootViewController = Web(); w.backgroundColor = UIColor(named: "Launch"); w.overrideUserInterfaceStyle = .dark; w.makeKeyAndVisible(); window = w
        return true
    }
    func application(_ a: UIApplication, performActionFor i: UIApplicationShortcutItem, completionHandler c: @escaping (Bool) -> Void) { Web.now?.cam(); c(true) }
    func application(_ a: UIApplication, open u: URL, options: [UIApplication.OpenURLOptionsKey: Any]) -> Bool { Web.now?.cam(); return true }
}

/// 快捷指令、操作按钮、锁屏按钮都能用它直接打开相机
@available(iOS 16.0, *)
struct OpenCamera: AppIntent {
    static var title: LocalizedStringResource = "打开相机直接拍"
    static var openAppWhenRun = true
    @MainActor func perform() async throws -> some IntentResult { if let w = Web.now { w.cam() } else { Web.pending = true }; return .result() }
}
@available(iOS 16.4, *)
struct Shortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] { AppShortcut(intent: OpenCamera(), phrases: ["打开\(.applicationName)", "用\(.applicationName)拍照"], shortTitle: "打开相机", systemImageName: "camera.fill") }
}
