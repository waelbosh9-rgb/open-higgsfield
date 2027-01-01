import AVFoundation
import UIKit
import WebKit

/// The studio in its own full-screen app. Every file is inside the app, so it needs no internet.
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Play even when the ring switch is on silent.
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        try? AVAudioSession.sharedInstance().setActive(true)
        window = UIWindow(frame: UIScreen.main.bounds)
        window?.rootViewController = Studio()
        window?.makeKeyAndVisible()
        return true
    }
}

final class Studio: UIViewController, WKUIDelegate, WKNavigationDelegate, WKURLSchemeHandler, WKScriptMessageHandlerWithReply {
    static let night = UIColor(red: 7 / 255, green: 15 / 255, blue: 21 / 255, alpha: 1)
    private var web: WKWebView!
    private var live = Set<ObjectIdentifier>()
    private var file: FileHandle?
    private var fileURL: URL?
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Self.night
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(self, forURLScheme: "sixteens")
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "sixteensSave")
        web = WKWebView(frame: view.bounds, configuration: c)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = Self.night
        web.scrollView.backgroundColor = Self.night
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.uiDelegate = self
        web.navigationDelegate = self
        view.addSubview(web)
        UIApplication.shared.isIdleTimerDisabled = true
        web.load(URLRequest(url: URL(string: "sixteens://app/index.html")!))
    }

    // MARK: files inside the app
    private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "wasm": "application/wasm", "woff2": "font/woff2", "webp": "image/webp", "png": "image/png", "mp3": "audio/mpeg", "ogg": "audio/ogg"]
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        live.insert(id)
        guard let url = task.request.url, let root = Bundle.main.url(forResource: "studio", withExtension: nil)?.standardizedFileURL else { return }
        let path = root.appendingPathComponent(url.path).standardizedFileURL
        DispatchQueue.global(qos: .userInitiated).async {
            let data = path.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: path, options: .mappedIfSafe) : nil
            DispatchQueue.main.async {
                guard self.live.remove(id) != nil else { return }
                let headers = ["Content-Type": Self.types[path.pathExtension] ?? "application/octet-stream", "Content-Length": String(data?.count ?? 0), "Access-Control-Allow-Origin": "*"]
                task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
                task.didReceive(data ?? Data())
                task.didFinish()
            }
        }
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }

    // MARK: links, microphone, memory
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == "sixteens" && url.host == "app" || url.scheme == "blob" { return decisionHandler(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) } // web links open in Safari, anything else goes nowhere
        decisionHandler(.cancel)
    }
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(type == .microphone && origin.protocol == "sixteens" ? .grant : .deny) // iOS still asks the person itself
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    // MARK: saving
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard let m = message.body as? [String: Any], let name = m["name"] as? String, let text = m["data"] as? String, let data = Data(base64Encoded: text) else { return replyHandler(nil, "The file could not be read.") }
        do {
            if m["first"] as? Bool == true {
                try? file?.close()
                let url = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
                try Data().write(to: url)
                file = try FileHandle(forWritingTo: url)
                fileURL = url
            }
            try file?.write(contentsOf: data)
            if m["last"] as? Bool == true, let url = fileURL {
                try file?.close()
                file = nil
                let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                sheet.popoverPresentationController?.sourceView = view
                sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
                present(sheet, animated: true)
            }
            replyHandler(true, nil)
        } catch { replyHandler(nil, "There is no room to save on this device.") }
    }
}
