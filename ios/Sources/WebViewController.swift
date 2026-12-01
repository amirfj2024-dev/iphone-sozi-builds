import UIKit
import WebKit
import AVFoundation

/// Full-screen web view that runs the same app as the Android version.
/// The small script below gives the page the same `window.AndroidApp` bridge it already knows.
final class WebViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, AVSpeechSynthesizerDelegate {
    private var web: WKWebView!
    private let schemeHandler = AppSchemeHandler()
    private let synth = AVSpeechSynthesizer()
    private var speechIds: [ObjectIdentifier: String] = [:]
    private var lightBackground = false

    private static let bridgeJS = """
    (function () {
      if (window.AndroidApp) return;
      var post = function (m) { try { window.webkit.messageHandlers.app.postMessage(m); } catch (e) {} };
      window.__IOS_APP = true;
      window.AndroidApp = {
        speak: function (t, l, r, id) { post({ k: "speak", t: String(t), l: String(l), r: Number(r) || 1, id: String(id) }); },
        stopSpeak: function () { post({ k: "stopSpeak" }); },
        exit: function () {},
        setStatusBar: function (c, light) { post({ k: "bar", light: !!light }); },
        getInsets: function () { return "0,0"; },
        uiTask: function (k) {},
        mediaUpdate: function (t, s, p) {},
        mediaStop: function () {}
      };
    })();
    """

    override var preferredStatusBarStyle: UIStatusBarStyle {
        lightBackground ? .darkContent : .lightContent
    }

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(schemeHandler, forURLScheme: "app")
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsAirPlayForMediaPlayback = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        if #available(iOS 14.0, *) {
            config.defaultWebpagePreferences.allowsContentJavaScript = true
        }
        let ucc = WKUserContentController()
        ucc.addUserScript(WKUserScript(source: Self.bridgeJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        ucc.add(WeakMessageHandler(self), name: "app")
        config.userContentController = ucc

        web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 7 / 255, green: 17 / 255, blue: 20 / 255, alpha: 1)
        web.scrollView.backgroundColor = web.backgroundColor
        web.scrollView.contentInsetAdjustmentBehavior = .never   // page draws edge to edge, CSS uses safe-area
        web.scrollView.bounces = false
        web.allowsBackForwardNavigationGestures = false
        web.navigationDelegate = self
        web.uiDelegate = self
        if #available(iOS 16.4, *) { web.isInspectable = true }
        view = web
        synth.delegate = self
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        web.load(URLRequest(url: URL(string: "app://localhost/index.html")!))
    }

    // MARK: messages from the page
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let k = m["k"] as? String else { return }
        switch k {
        case "speak":
            speak(text: m["t"] as? String ?? "", lang: m["l"] as? String ?? "ru-RU",
                  rate: (m["r"] as? NSNumber)?.floatValue ?? 1, id: m["id"] as? String ?? "")
        case "stopSpeak":
            speechIds.removeAll()
            synth.stopSpeaking(at: .immediate)
        case "bar":
            lightBackground = (m["light"] as? Bool) ?? false
            setNeedsStatusBarAppearanceUpdate()
        default:
            break
        }
    }

    // MARK: book reading voice
    private func speak(text: String, lang: String, rate: Float, id: String) {
        let voice = AVSpeechSynthesisVoice(language: lang)
            ?? AVSpeechSynthesisVoice(language: String(lang.prefix(2)))
        guard let v = voice else {
            js("window.__ttsUnavailable && window.__ttsUnavailable()")
            return
        }
        let u = AVSpeechUtterance(string: text)
        u.voice = v
        u.rate = max(AVSpeechUtteranceMinimumSpeechRate,
                     min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * rate))
        u.pitchMultiplier = 0.95
        speechIds[ObjectIdentifier(u)] = id
        synth.speak(u)
    }

    func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) {
        guard let id = speechIds.removeValue(forKey: ObjectIdentifier(u)) else { return }
        let safe = id.replacingOccurrences(of: "'", with: "")
        js("window.__ttsDone && window.__ttsDone('\(safe)')")
    }

    func speechSynthesizer(_ s: AVSpeechSynthesizer, didCancel u: AVSpeechUtterance) {
        speechIds.removeValue(forKey: ObjectIdentifier(u))
    }

    private func js(_ code: String) {
        DispatchQueue.main.async { self.web.evaluateJavaScript(code, completionHandler: nil) }
    }

    // MARK: links — the app stays inside, outside sites open in Safari
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.scheme == "app" || url.scheme == "blob" || url.scheme == "about" || url.scheme == "data" {
            decisionHandler(.allow); return
        }
        if action.targetFrame?.isMainFrame ?? true, action.navigationType == .linkActivated || action.targetFrame == nil {
            UIApplication.shared.open(url)
            decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "http" || url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    // If iOS ever drops the page from memory in the background, load it again.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}

/// Avoids a retain cycle between the web view and its message handler.
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(ucc, didReceive: message)
    }
}
