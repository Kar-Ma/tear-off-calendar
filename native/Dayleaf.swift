// Tear Off Calendar: a small AppKit shell around the offline web renderer.
//
// Responsibilities: menu-bar app (no Dock icon), a transparent borderless window that can
// sit at three desktop levels, persistence of the renderer's state in UserDefaults, window
// dragging, trackpad haptics during a tear, and telling the renderer when the date may
// have changed (wake, midnight, clock change). Internal names still say "Dayleaf" so
// prototype preferences carry over; see docs/ARCHITECTURE.md.
import Cocoa
import WebKit

final class CalendarWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler,
    WKNavigationDelegate, NSWindowDelegate
{
    static let showNotification = Notification.Name("local.dayleaf.prototype.show")

    var window: CalendarWindow!
    var web: WKWebView!
    var statusItem: NSStatusItem!
    /// The draggable header, reported by the page in CSS pixels from the top-left of the
    /// web view: its height and the rectangles of controls inside it. Mouse-downs inside it
    /// start a native window drag synchronously, like Electron's -webkit-app-region. (0.1.0
    /// started the drag from an asynchronous script message, which arrives too late for a
    /// quick drag.)
    var dragHeight: CGFloat = 0
    var dragExclusions: [NSRect] = []
    var mouseMonitor: Any?

    func applicationDidFinishLaunching(_ notification: Notification) {
        if handOffToRunningInstance() { return }
        NSApp.setActivationPolicy(.accessory)

        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "dayleaf")
        installSavedState(UserDefaults.standard.string(forKey: "calendarState"), into: config.userContentController)
        web = WKWebView(frame: .zero, configuration: config)
        web.setValue(false, forKey: "drawsBackground")
        web.navigationDelegate = self

        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 900)
        let width: CGFloat = min(680, screen.width - 80)
        let height: CGFloat = min(880, screen.height - 40)
        window = CalendarWindow(
            contentRect: NSRect(
                x: screen.midX - width / 2, y: screen.maxY - height - 20, width: width,
                height: height),
            styleMask: [.borderless, .resizable], backing: .buffered, defer: false)
        window.title = "Tear Off Calendar"
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = false
        window.contentView = web
        window.minSize = NSSize(width: 440, height: 380)
        window.maxSize = NSSize(width: 1000, height: 1600)
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.setFrameAutosaveName("DayleafCalendar")
        if let screen = window.screen, !screen.visibleFrame.intersects(window.frame) {
            window.center()
        }
        applyLevel(UserDefaults.standard.string(forKey: "windowLevel") ?? "normal")
        buildMenus()

        mouseMonitor = NSEvent.addLocalMonitorForEvents(matching: .leftMouseDown) {
            [weak self] event in
            guard let self = self, event.window === self.window,
                let content = self.window.contentView
            else { return event }
            let p = event.locationInWindow
            let point = NSPoint(x: p.x, y: content.bounds.height - p.y)  // top-left origin
            guard content.bounds.contains(p), point.y < self.dragHeight,
                !self.dragExclusions.contains(where: { $0.contains(point) })
            else { return event }
            self.window.performDrag(with: event)
            return nil
        }

        guard let rootURL = Bundle.main.resourceURL?.appendingPathComponent("web"),
            FileManager.default.fileExists(
                atPath: rootURL.appendingPathComponent("index.html").path)
        else {
            showError("Calendar files are missing.")
            return
        }
        web.loadFileURL(
            rootURL.appendingPathComponent("index.html"), allowingReadAccessTo: rootURL)
        showCalendar()

        // The renderer re-checks the date whenever it may have changed.
        let workspace = NSWorkspace.shared.notificationCenter
        workspace.addObserver(
            self, selector: #selector(refresh), name: NSWorkspace.didWakeNotification,
            object: nil)
        workspace.addObserver(
            self, selector: #selector(refresh), name: NSWorkspace.screensDidWakeNotification,
            object: nil)
        NotificationCenter.default.addObserver(
            self, selector: #selector(refresh), name: .NSCalendarDayChanged, object: nil)
        NotificationCenter.default.addObserver(
            self, selector: #selector(refresh), name: .NSSystemClockDidChange, object: nil)
        NotificationCenter.default.addObserver(
            self, selector: #selector(refresh), name: .NSSystemTimeZoneDidChange, object: nil)
        DistributedNotificationCenter.default().addObserver(
            self, selector: #selector(showCalendar), name: AppDelegate.showNotification,
            object: nil)
    }

    /// Two copies of the app share one UserDefaults domain and would overwrite each
    /// other's progress. If another copy is already running, ask it to show itself and quit.
    func handOffToRunningInstance() -> Bool {
        guard let id = Bundle.main.bundleIdentifier else { return false }
        let others = NSRunningApplication.runningApplications(withBundleIdentifier: id)
            .filter { $0.processIdentifier != ProcessInfo.processInfo.processIdentifier }
        guard !others.isEmpty else { return false }
        DistributedNotificationCenter.default().postNotificationName(
            AppDelegate.showNotification, object: nil, userInfo: nil,
            deliverImmediately: true)
        NSApp.terminate(nil)
        return true
    }

    func buildMenus() {
        let menu = NSMenu()
        func item(_ title: String, _ action: Selector, _ key: String = "") {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
            i.target = self
            menu.addItem(i)
        }
        item("Show calendar", #selector(showCalendar))
        item("Settings", #selector(showSettings), ",")
        item("Reset position", #selector(resetPosition))
        menu.addItem(.separator())
        item("Quit Tear Off Calendar", #selector(quit), "q")
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        statusItem.button?.image = NSImage(
            systemSymbolName: "calendar", accessibilityDescription: "Tear Off Calendar")
        statusItem.menu = menu
        let mainMenu = NSMenu()
        let root = NSMenuItem()
        mainMenu.addItem(root)
        root.submenu = menu.copy() as? NSMenu
        NSApp.mainMenu = mainMenu
    }

    func showError(_ text: String) {
        let alert = NSAlert()
        alert.messageText = "Tear Off Calendar couldn't start"
        alert.informativeText = text
        alert.runModal()
    }

    @objc func showCalendar() {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }
    @objc func showSettings() {
        showCalendar()
        web.evaluateJavaScript("window.dayleaf?.showSettings()")
    }
    @objc func resetPosition() {
        window.center()
        showCalendar()
    }
    @objc func quit() { NSApp.terminate(nil) }
    @objc func refresh() { web?.evaluateJavaScript("window.dayleaf?.refresh()") }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        sender.orderOut(nil)
        return false
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        false
    }

    func applyLevel(_ level: String) {
        switch level {
        case "desktop":
            window.level = NSWindow.Level(
                rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
            window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        case "floating":
            window.level = .floating
            window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        default:
            window.level = .normal
            window.collectionBehavior = []
        }
        UserDefaults.standard.set(level, forKey: "windowLevel")
    }

    /// Force Touch trackpad feedback while paper tears. Silently does nothing elsewhere.
    func haptic(_ kind: String) {
        let performer = NSHapticFeedbackManager.defaultPerformer
        performer.perform(kind == "snap" ? .levelChange : .alignment, performanceTime: .now)
    }

    func userContentController(
        _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
    ) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any],
            let action = body["action"] as? String
        else { return }
        switch action {
        case "save":
            if let value = body["value"] as? String {
                UserDefaults.standard.set(value, forKey: "calendarState")
                // Keep the document-start copy current, so a reload or crash recovery
                // starts from this save rather than from launch (Codex review, 3 Nov).
                installSavedState(value, into: userContentController)
            }
        case "hide": window.orderOut(nil)
        case "dragRegion":
            if let region = body["value"] as? [String: Any] {
                // WebKit hands numbers over as NSNumber; a mix of integers and fractions
                // does not bridge to [[Double]] (that cast silently failed in 0.2 and made
                // the Settings and Hide buttons start window drags), so read each one.
                func num(_ v: Any?) -> CGFloat { CGFloat((v as? NSNumber)?.doubleValue ?? 0) }
                dragHeight = num(region["height"])
                dragExclusions = (region["exclude"] as? [[Any]] ?? []).compactMap { r in
                    r.count == 4
                        ? NSRect(x: num(r[0]), y: num(r[1]), width: num(r[2]), height: num(r[3]))
                        : nil
                }
            }
        case "haptic": haptic(body["value"] as? String ?? "tick")
        case "level": if let level = body["value"] as? String { applyLevel(level) }
        case "reset": resetPosition()
        case "fit", "ready": fitContent()
        default: break
        }
    }

    /// Hands the saved state to the page at document start as `window.DAYLEAF_STATE`.
    /// WebKit keeps user scripts for the life of the controller, so this replaces the old
    /// copy on every save. The page also compares save counts (`rev`) with localStorage.
    func installSavedState(_ saved: String?, into controller: WKUserContentController) {
        controller.removeAllUserScripts()
        guard let saved = saved,
            let bytes = try? JSONSerialization.data(withJSONObject: [saved]),
            let encoded = String(data: bytes, encoding: .utf8)
        else { return }
        controller.addUserScript(
            WKUserScript(
                source: "window.DAYLEAF_STATE = \(encoded)[0];",
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func fitContent() {
        web.evaluateJavaScript("Math.ceil(document.body.getBoundingClientRect().height)") {
            [weak self] value, _ in
            guard let self = self, let h = value as? Double else { return }
            let maxH = (self.window.screen ?? NSScreen.main)?.visibleFrame.height ?? 900
            var f = self.window.frame
            let newH = min(maxH - 30, max(400, CGFloat(h) + 12))
            f.origin.y += f.height - newH
            f.size.height = newH
            self.window.setFrame(f, display: true, animate: false)
        }
    }

    func webView(
        _ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if let url = navigationAction.request.url, navigationAction.navigationType == .linkActivated,
            ["https", "http"].contains(url.scheme ?? "")
        {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
    func webView(
        _ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
        withError error: Error
    ) {
        showError(error.localizedDescription)
    }
}

let application = NSApplication.shared
let delegate = AppDelegate()
application.delegate = delegate
application.run()
