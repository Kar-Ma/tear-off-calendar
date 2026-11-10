// Runs a page in headless WebKit (the engine the Mac app uses) and prints what its
// `window.run()` resolves to. tools/layout/fit.mjs uses it to measure text with the real
// fonts; nothing is shown on screen.
//
//   swift tools/layout/webkit.swift <page.html> [timeout seconds]
//
// The page is loaded from file://, so it may read files next to it (fonts, its script).
import AppKit
import WebKit

let args = CommandLine.arguments
guard args.count >= 2 else {
  FileHandle.standardError.write("usage: webkit.swift <page.html> [timeout]\n".data(using: .utf8)!)
  exit(2)
}
let page = URL(fileURLWithPath: args[1]).standardizedFileURL
let timeout = args.count > 2 ? Double(args[2]) ?? 300 : 300

final class Runner: NSObject, WKNavigationDelegate {
  func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
    view.callAsyncJavaScript("return await window.run()", arguments: [:], in: nil, in: .page) {
      result in
      switch result {
      case .success(let value):
        print(value as? String ?? String(describing: value))
        exit(0)
      case .failure(let error):
        FileHandle.standardError.write("page failed: \(error)\n".data(using: .utf8)!)
        exit(1)
      }
    }
  }
}

let app = NSApplication.shared
let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1200, height: 850))
let runner = Runner()
view.navigationDelegate = runner
view.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + timeout) {
  FileHandle.standardError.write("timed out after \(timeout) s\n".data(using: .utf8)!)
  exit(1)
}
app.run()
