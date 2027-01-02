import AVKit
import UIKit
import WebKit

/// 界面和修图都在 App 里自带的网页程序中，全部离线；相机、相册走上面的 Swift
final class Web: UIViewController, WKURLSchemeHandler, WKScriptMessageHandlerWithReply, WKNavigationDelegate, WKUIDelegate {
    static weak var now: Web?
    static var pending = false
    private var web: WKWebView!
    private var live = Set<ObjectIdentifier>()
    private let files = DispatchQueue(label: "web.files", qos: .userInitiated, attributes: .concurrent)
    private let tap = UIImpactFeedbackGenerator(style: .medium), soft = UIImpactFeedbackGenerator(style: .light), good = UINotificationFeedbackGenerator()

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func loadView() {
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(self, forURLScheme: "app")
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "cam")
        c.userContentController.addUserScript(WKUserScript(source: "window.__ios={v:1};", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #if targetEnvironment(simulator)
        if let p = ProcessInfo.processInfo.environment["CP_JS"], let s = try? String(contentsOfFile: p, encoding: .utf8) { c.userContentController.addUserScript(WKUserScript(source: s, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
        #endif
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self; web.uiDelegate = self
        web.isOpaque = false; web.backgroundColor = UIColor(named: "Launch"); web.scrollView.backgroundColor = UIColor(named: "Launch")
        web.scrollView.contentInsetAdjustmentBehavior = .never; web.scrollView.bounces = false
        web.allowsBackForwardNavigationGestures = false; web.allowsLinkPreview = false
        view = web
        if #available(iOS 17.2, *) { // 音量键、相机按钮当快门
            let i = AVCaptureEventInteraction { [weak self] e in if e.phase == .ended { self?.js("window.__shutter&&window.__shutter()") } }
            i.isEnabled = true; web.addInteraction(i)
        }
    }
    override func viewDidLoad() {
        super.viewDidLoad(); Web.now = self
        Eye.shared.onTilt = { [weak self] x, y, z in self?.js(String(format: "window.__tilt&&window.__tilt(%.2f,%.2f,%.2f)", x, y, z)) }
        load()
    }
    private func load() { let hash = Web.pending ? "#cam" : ""; Web.pending = false; web.load(URLRequest(url: URL(string: "app://cam/index.html" + hash)!)) }
    override func viewDidAppear(_ a: Bool) { super.viewDidAppear(a); turn() }
    override func viewWillTransition(to s: CGSize, with c: UIViewControllerTransitionCoordinator) { super.viewWillTransition(to: s, with: c); c.animate(alongsideTransition: { _ in self.turn() }, completion: { _ in self.turn() }) }
    private func turn() { if let o = view.window?.windowScene?.interfaceOrientation { Eye.shared.turn(o) } }
    private func js(_ s: String) { web.evaluateJavaScript(s, completionHandler: nil) }
    /// 从长按图标、快捷指令进来：直接到相机
    func cam() { js("window.__cam?window.__cam():(location.hash='#cam')") }

    // MARK: 网页要文件、要画面、按快门
    func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
        live.insert(ObjectIdentifier(t)); let u = t.request.url!, q = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems ?? [], v: (String) -> String = { k in q.first { $0.name == k }?.value ?? "" }
        switch u.path {
        case "/__cam/frame": Eye.shared.frame(after: Int(v("n")) ?? 0, side: Int(v("s")) ?? 1440) { f in DispatchQueue.main.async { self.send(t, f?.data, "image/jpeg", ["X-N": "\(f?.n ?? 0)"]) } }
        case "/__cam/photo": Eye.shared.photo(max: Int(v("max")) ?? 3600, live: v("live") == "1", quick: v("quick") == "1") { p in DispatchQueue.main.async { self.send(t, p?.data, "image/jpeg", ["X-Id": p?.id ?? "", "X-W": "\(p?.w ?? 0)", "X-H": "\(p?.h ?? 0)", "X-Live": p?.live == true ? "1" : "0"]) } }
        default: files.async {
            let p = u.path.isEmpty || u.path == "/" ? "/index.html" : u.path, root = Bundle.main.bundleURL.appendingPathComponent("www").standardizedFileURL, f = root.appendingPathComponent(p).standardizedFileURL
            let d = f.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: f, options: .mappedIfSafe) : nil
            DispatchQueue.main.async { self.send(t, d, Web.mime(f.pathExtension), [:]) }
        }
        }
    }
    func webView(_ w: WKWebView, stop t: WKURLSchemeTask) { live.remove(ObjectIdentifier(t)) }
    private func send(_ t: WKURLSchemeTask, _ d: Data?, _ type: String, _ h: [String: String]) {
        guard live.remove(ObjectIdentifier(t)) != nil, let u = t.request.url else { return }
        var head = h; head["Content-Type"] = type; head["Content-Length"] = "\(d?.count ?? 0)"; head["Cache-Control"] = "no-store"
        t.didReceive(HTTPURLResponse(url: u, statusCode: d == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head)!)
        if let d = d { t.didReceive(d) }; t.didFinish()
    }
    static func mime(_ e: String) -> String { ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json", "wasm": "application/wasm", "mp3": "audio/mpeg", "png": "image/png", "woff2": "font/woff2", "webmanifest": "application/manifest+json"][e] ?? "application/octet-stream" }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler r: @escaping (Any?, String?) -> Void) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == "app", let b = m.body as? [String: Any], let k = b["k"] as? String else { r(nil, "no"); return }
        let num = { (k: String) in (b[k] as? NSNumber)?.doubleValue ?? 0 }, yes = (b["v"] as? NSNumber)?.boolValue ?? false, e = Eye.shared
        switch k {
        case "open": Log.w("open"); UIApplication.shared.isIdleTimerDisabled = true; turn(); e.open(front: (b["front"] as? NSNumber)?.boolValue ?? false, live: (b["live"] as? NSNumber)?.boolValue ?? false) { x in DispatchQueue.main.async { r(x, nil) } }; return
        case "save": Album.save(b) { x in DispatchQueue.main.async { r(x, nil) } }; return
        case "close": UIApplication.shared.isIdleTimerDisabled = false; e.close()
        case "zoom": e.zoom(num("v"))
        case "torch": e.torch(yes)
        case "play": film(b["id"] as? String ?? "")
        case "live": e.live(yes)
        case "ev": e.bias(num("v"))
        case "focus": e.focus(x: num("x"), y: num("y"))
        case "buzz": switch b["v"] as? String { case "ok": good.notificationOccurred(.success); case "light": soft.impactOccurred(); default: tap.impactOccurred() }
        case "log": Log.w("js " + String((b["v"] as? String ?? "").prefix(600)))
        default: break
        }
        r(["ok": true], nil)
    }

    /// 看实况：用苹果自己的播放器
    private func film(_ id: String) {
        if id.isEmpty { dismiss(animated: false); return }
        Store.movie(id) { u in DispatchQueue.main.async { guard let u = u, self.presentedViewController == nil else { return }; let p = AVPlayerViewController(); p.player = AVPlayer(url: u); self.present(p, animated: true) { p.player?.play() } } }
    }

    // MARK: 只准打开 App 自带的文件，不连网
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) { let s = a.request.url?.scheme ?? ""; d(["app", "blob", "about"].contains(s) ? .allow : .cancel) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { Log.w("web process gone"); load() }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { Log.w("fail \(e)") }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { Log.w("fail \(e)") }
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler d: @escaping (WKPermissionDecision) -> Void) { d(.grant) }
    func webView(_ w: WKWebView, requestDeviceOrientationAndMotionPermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, decisionHandler d: @escaping (WKPermissionDecision) -> Void) { d(.grant) }
}
