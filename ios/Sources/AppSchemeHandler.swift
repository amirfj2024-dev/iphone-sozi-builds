import Foundation
import WebKit
import UniformTypeIdentifiers

/// Serves the bundled web app at app://localhost/… and downloads files for it at app://localhost/__proxy?u=…
/// (the proxy is used when a site does not allow direct downloads from the app).
final class AppSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: URL = Bundle.main.resourceURL!.appendingPathComponent("www", isDirectory: true)
    private var live = Set<ObjectIdentifier>()
    private let lock = NSLock()
    private lazy var session: URLSession = {
        let c = URLSessionConfiguration.default
        c.timeoutIntervalForRequest = 60
        c.httpAdditionalHeaders = ["User-Agent": "Mozilla/5.0 (iPhone) QuranTabiat/5.3"]
        return URLSession(configuration: c)
    }()

    private func isLive(_ t: WKURLSchemeTask) -> Bool {
        lock.lock(); defer { lock.unlock() }
        return live.contains(ObjectIdentifier(t))
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        lock.lock(); live.insert(ObjectIdentifier(task)); lock.unlock()
        guard let url = task.request.url else { fail(task, code: 400); return }

        if url.path == "/__proxy" {
            proxy(task, url: url)
            return
        }

        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst()))
        // never serve anything outside the www folder
        guard file.standardizedFileURL.path.hasPrefix(root.standardizedFileURL.path),
              let data = try? Data(contentsOf: file) else {
            fail(task, code: 404); return
        }
        let headers = [
            "Content-Type": mime(for: file),
            "Content-Length": String(data.count),
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*"
        ]
        finish(task, url: url, status: 200, headers: headers, body: data)
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        lock.lock(); live.remove(ObjectIdentifier(task)); lock.unlock()
    }

    private func proxy(_ task: WKURLSchemeTask, url: URL) {
        guard let comps = URLComponents(url: url, resolvingAgainstBaseURL: false),
              let target = comps.queryItems?.first(where: { $0.name == "u" })?.value,
              let remote = URL(string: target),
              remote.scheme == "https" || remote.scheme == "http" else {
            fail(task, code: 400); return
        }
        session.dataTask(with: remote) { [weak self] data, response, _ in
            guard let self = self else { return }
            DispatchQueue.main.async {
                guard let http = response as? HTTPURLResponse, let data = data, (200..<300).contains(http.statusCode) else {
                    self.fail(task, code: 502); return
                }
                let type = http.value(forHTTPHeaderField: "Content-Type") ?? "application/octet-stream"
                self.finish(task, url: url, status: 200, headers: [
                    "Content-Type": type,
                    "Content-Length": String(data.count),
                    "X-Length": String(data.count),
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Expose-Headers": "X-Length"
                ], body: data)
            }
        }.resume()
    }

    private func finish(_ task: WKURLSchemeTask, url: URL, status: Int, headers: [String: String], body: Data) {
        guard isLive(task),
              let resp = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else { return }
        task.didReceive(resp)
        task.didReceive(body)
        task.didFinish()
        lock.lock(); live.remove(ObjectIdentifier(task)); lock.unlock()
    }

    private func fail(_ task: WKURLSchemeTask, code: Int) {
        guard isLive(task), let url = task.request.url else { return }
        finish(task, url: url, status: code, headers: ["Content-Type": "text/plain", "Access-Control-Allow-Origin": "*"],
               body: Data("error \(code)".utf8))
    }

    private func mime(for file: URL) -> String {
        switch file.pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        case "mp4": return "video/mp4"
        case "mp3": return "audio/mpeg"
        default:
            return UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
