import AVFoundation
import SwiftUI
import UniformTypeIdentifiers
import WebKit

@main
struct SchoolApp: App {
    var body: some Scene {
        WindowGroup {
            SchoolView().background(Color(red: 7 / 255, green: 15 / 255, blue: 21 / 255)).preferredColorScheme(.dark)
        }
    }
}

struct SchoolView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> SchoolController { SchoolController() }
    func updateUIViewController(_ c: SchoolController, context: Context) {}
}

/// Shows the music school, which is inside the app as files, and joins it to the App Store.
final class SchoolController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private var web: WKWebView!
    private let store = Store()
    private var pageReady = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 7 / 255, green: 15 / 255, blue: 21 / 255, alpha: 1)
        // Music is heard even when the ring switch is off.
        try? AVAudioSession.sharedInstance().setCategory(.playback)

        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Files(), forURLScheme: Files.scheme)
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        // The same `App` object that the Android app gives to native.js. The iPhone has a voice of its own.
        let bridge = """
        window.App = (() => { const go = (what, value) => webkit.messageHandlers.app.postMessage({what, value: value ?? null});
          return {store: 'apple', full: () => \(store.full), ready: () => go('ready'), refresh: () => go('refresh'), buy: id => go('buy', id), awake: on => go('awake', on)}; })();
        """
        c.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        c.userContentController.add(self, name: "app")

        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = view.backgroundColor
        web.allowsBackForwardNavigationGestures = true
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor), web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor), web.trailingAnchor.constraint(equalTo: safe.trailingAnchor)
        ])

        store.changed = { [weak self] note in self?.sendShop(note) }
        NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.js("Native.pause()") }
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self, self.pageReady else { return }
            Task { await self.store.refresh(asked: false) }
        }
        web.load(URLRequest(url: Files.home))
    }

    private func js(_ code: String) { if pageReady { web.evaluateJavaScript(code) } }

    private func sendShop(_ note: String) {
        let data = (try? JSONSerialization.data(withJSONObject: store.offers)) ?? Data("[]".utf8)
        let offers = store.offers.isEmpty ? "null" : String(decoding: data, as: UTF8.self)
        js("Native.shop(\(store.full), \(offers), '\(note)')")
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let body = m.body as? [String: Any], let what = body["what"] as? String else { return }
        switch what {
        case "ready": pageReady = true; Task { await store.refresh(asked: false) }
        case "refresh": Task { await store.refresh(asked: true) }
        case "buy": if let id = body["value"] as? String { Task { await store.buy(id) } }
        case "awake": UIApplication.shared.isIdleTimerDisabled = body["value"] as? Bool ?? false
        default: break
        }
    }

    // Only the app's own pages open here. Every other link opens in the browser or its own app.
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = a.request.url else { return done(.cancel) }
        if url.scheme == Files.scheme { return done(.allow) }
        open(url)
        done(.cancel)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = a.request.url { open(url) }
        return nil
    }

    private func open(_ url: URL) { if ["https", "http", "mailto"].contains(url.scheme ?? "") { UIApplication.shared.open(url) } }

    // iOS itself still asks the student before the first use of the microphone.
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler done: @escaping (WKPermissionDecision) -> Void) {
        done(type == .microphone && o.`protocol` == Files.scheme ? .grant : .deny)
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { pageReady = false; w.load(URLRequest(url: Files.home)) }
}

/// Reads the pages from inside the app.
final class Files: NSObject, WKURLSchemeHandler {
    static let scheme = "school", home = URL(string: "school://app/index.html")!
    private let root = Bundle.main.bundleURL.appendingPathComponent("www", isDirectory: true).standardizedFileURL

    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        let kind = file.pathExtension == "js" ? "text/javascript" : UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let text = kind.hasPrefix("text/") ? kind + "; charset=utf-8" : kind
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": text, "Content-Length": String(data.count)])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}
}
