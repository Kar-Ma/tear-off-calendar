// Tear Off Calendar: a small AppKit shell around the offline web renderer.
//
// Responsibilities: menu-bar app (no Dock icon), a transparent borderless window that can
// sit at three desktop levels, persistence of the renderer's state in UserDefaults, window
// dragging, trackpad haptics during a tear, and telling the renderer when the date may
// have changed (wake, midnight, clock change). Also: Open at Login, the About panel and a
// one-time hint pointing at the menu-bar icon. Internal names still say "Dayleaf"; the
// release bundle id copies the prototype's preferences once (see migratePrototypeDefaults).
import Cocoa
import ServiceManagement
import Sparkle
import WebKit

/// The bundle id the prototype shipped with (0.1.0 to Dec 2026). Its UserDefaults hold the
/// progress of everyone who ran a build from source before the release id.
let prototypeBundleID = "local.dayleaf.prototype"

// MARK: menu-bar icon
/// The menu-bar icon: a sheet with today's date under the torn stub of yesterday's (owner's
/// pick, 22 Dec 2026). It is a template image, so macOS colours it to suit the menu bar, and
/// it is drawn from shapes, so it is sharp on any display. Points, y up.
enum MenuBarIcon {
    static let size = NSSize(width: 20, height: 18)

    static func image(day: Int, updateAvailable: Bool, fontURL: URL?) -> NSImage {
        let font = dateFont(fontURL)
        let image = NSImage(size: size, flipped: false) { _ in
            draw(day: day, updateAvailable: updateAvailable, font: font)
            return true
        }
        image.isTemplate = true
        return image
    }

    /// The typeface of the big date on the sheet, read from the page's own font file.
    private static func dateFont(_ url: URL?) -> NSFont {
        let points: CGFloat = 11.4
        if let url = url,
            let fonts = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL)
                as? [CTFontDescriptor],
            let first = fonts.first
        {
            return CTFontCreateWithFontDescriptor(first, points, nil) as NSFont
        }
        return .systemFont(ofSize: points, weight: .heavy)
    }

    private static func draw(day: Int, updateAvailable: Bool, font: NSFont) {
        guard let g = NSGraphicsContext.current?.cgContext else { return }
        NSColor.black.set()

        // The stub left in the binding: rounded on top, torn below.
        let stub = NSBezierPath()
        stub.move(to: NSPoint(x: 1, y: 13.6))
        stub.line(to: NSPoint(x: 1, y: 15.8))
        stub.appendArc(from: NSPoint(x: 1, y: 17), to: NSPoint(x: 2.2, y: 17), radius: 1.2)
        stub.line(to: NSPoint(x: 17.8, y: 17))
        stub.appendArc(from: NSPoint(x: 19, y: 17), to: NSPoint(x: 19, y: 15.8), radius: 1.2)
        for step in 0...12 {
            stub.line(to: NSPoint(x: 19 - 1.5 * Double(step), y: step % 2 == 0 ? 13.6 : 12.3))
        }
        stub.close()
        stub.fill()

        // Today's sheet, its lower-left corner lifted.
        let sheet = NSBezierPath()
        sheet.lineWidth = 1.3
        sheet.move(to: NSPoint(x: 1.7, y: 12.2))
        sheet.line(to: NSPoint(x: 1.7, y: 5))
        sheet.line(to: NSPoint(x: 5, y: 1.65))
        sheet.line(to: NSPoint(x: 16.9, y: 1.65))
        sheet.appendArc(
            from: NSPoint(x: 18.3, y: 1.65), to: NSPoint(x: 18.3, y: 3.05), radius: 1.4)
        sheet.line(to: NSPoint(x: 18.3, y: 12.2))
        sheet.stroke()

        // The date, centred by its ink; two digits sit a little right, clear of the corner.
        let text = NSAttributedString(
            string: String(day),
            attributes: [.font: font, .foregroundColor: NSColor.black, .kern: 0.15])
        let line = CTLineCreateWithAttributedString(text)
        let ink = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
        g.textPosition = CGPoint(
            x: 10 + (day > 9 ? 0.4 : 0) - ink.midX, y: 7.3 - ink.midY)
        CTLineDraw(line, g)

        // An update is waiting: a dot on the top-right corner, with a clear ring around it.
        if updateAvailable {
            let dot = CGRect(x: 14, y: 12, width: 6, height: 6)
            g.setBlendMode(.clear)
            g.fillEllipse(in: dot.insetBy(dx: -1.3, dy: -1.3))
            g.setBlendMode(.normal)
            g.fillEllipse(in: dot)
        }
    }
}
// MARK: end of menu-bar icon

final class CalendarWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler,
    WKNavigationDelegate, NSWindowDelegate, NSMenuDelegate, SPUUpdaterDelegate,
    SPUStandardUserDriverDelegate
{
    /// Posted by a second copy of the app to ask the running one to show itself.
    static let showNotification = Notification.Name(
        (Bundle.main.bundleIdentifier ?? prototypeBundleID) + ".show")

    var window: CalendarWindow!
    var web: WKWebView!
    var statusItem: NSStatusItem!
    /// What the menu-bar icon shows now, so it's redrawn only when that changes.
    var shownIcon: (day: Int, update: Bool)?
    var updateAvailable = false { didSet { updateMenuBarIcon() } }
    /// The draggable header, reported by the page in CSS pixels from the top-left of the
    /// web view: its height and the rectangles of controls inside it. Mouse-downs inside it
    /// start a native window drag synchronously, like Electron's -webkit-app-region. (0.1.0
    /// started the drag from an asynchronous script message, which arrives too late for a
    /// quick drag.)
    var dragHeight: CGFloat = 0
    var dragExclusions: [NSRect] = []
    var mouseMonitor: Any?
    var loginMenuItem: NSMenuItem?
    /// Sparkle (docs/RELEASE.md). Started only when the build carries an update-signing key
    /// (SUPublicEDKey), so development builds never check for updates.
    var updaterController: SPUStandardUpdaterController!
    var updateMenuItem: NSMenuItem?
    var autoUpdateMenuItem: NSMenuItem?

    func applicationDidFinishLaunching(_ notification: Notification) {
        if handOffToRunningInstance() { return }
        NSApp.setActivationPolicy(.accessory)
        migratePrototypeDefaults()
        updaterController = SPUStandardUpdaterController(
            startingUpdater: Bundle.main.object(forInfoDictionaryKey: "SUPublicEDKey") != nil,
            updaterDelegate: self, userDriverDelegate: self)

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
        showWelcomeOnce()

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
        item("Open at login", #selector(toggleLoginItem))
        loginMenuItem = menu.items.last
        menu.addItem(.separator())
        let check = NSMenuItem(
            title: "Check for Updates…",
            action: #selector(SPUStandardUpdaterController.checkForUpdates(_:)), keyEquivalent: "")
        check.target = updaterController
        menu.addItem(check)
        updateMenuItem = check
        item("Check for updates automatically", #selector(toggleAutomaticChecks))
        autoUpdateMenuItem = menu.items.last
        item("About Tear Off Calendar", #selector(showAbout))
        item("Quit Tear Off Calendar", #selector(quit), "q")
        menu.delegate = self
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        statusItem.menu = menu
        updateMenuBarIcon()
        let mainMenu = NSMenu()
        let root = NSMenuItem()
        mainMenu.addItem(root)
        root.submenu = menu.copy() as? NSMenu
        NSApp.mainMenu = mainMenu
    }

    /// Shows today's real date, whichever sheet the calendar is on.
    func updateMenuBarIcon() {
        guard let button = statusItem?.button else { return }
        let today = Date()
        let day = Calendar(identifier: .gregorian).component(.day, from: today)
        if let shown = shownIcon, shown == (day, updateAvailable) { return }
        shownIcon = (day, updateAvailable)
        button.image = MenuBarIcon.image(
            day: day, updateAvailable: updateAvailable,
            fontURL: Bundle.main.resourceURL?.appendingPathComponent("web/date.ttf"))
        button.setAccessibilityLabel(
            "Tear Off Calendar, "
                + DateFormatter.localizedString(from: today, dateStyle: .full, timeStyle: .none)
                + (updateAvailable ? ", update available" : ""))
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

    // --- Release: preferences migration, Open at Login, About, first-launch hint ----------

    /// Copies the prototype's progress and window preferences into this bundle id's
    /// defaults once, so people who ran the prototype keep their place in the calendar.
    /// Runs only when this domain has no saved calendar yet.
    func migratePrototypeDefaults() {
        let defaults = UserDefaults.standard
        guard Bundle.main.bundleIdentifier != prototypeBundleID,
            defaults.string(forKey: "calendarState") == nil,
            !defaults.bool(forKey: "migratedPrototype"),
            let old = UserDefaults(suiteName: prototypeBundleID)
        else { return }
        for key in ["calendarState", "windowLevel"] {
            if let value = old.string(forKey: key) { defaults.set(value, forKey: key) }
        }
        if let frame = old.string(forKey: "NSWindow Frame DayleafCalendar") {
            defaults.set(frame, forKey: "NSWindow Frame DayleafCalendar")
        }
        defaults.set(true, forKey: "migratedPrototype")
    }

    var opensAtLogin: Bool { SMAppService.mainApp.status == .enabled }

    /// Registers or unregisters the app as a login item. macOS may ask the person to
    /// approve it in System Settings > General > Login Items; we then point them there.
    func setOpensAtLogin(_ on: Bool) {
        do {
            if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
        } catch {
            if on, SMAppService.mainApp.status == .requiresApproval {
                SMAppService.openSystemSettingsLoginItems()
            } else {
                NSLog("Open at login: %@", error.localizedDescription)
            }
        }
        reportLoginItem()
    }
    @objc func toggleLoginItem() { setOpensAtLogin(!opensAtLogin) }
    func reportLoginItem() {
        web?.evaluateJavaScript("window.dayleaf?.setLoginItem(\(opensAtLogin))")
    }
    func menuNeedsUpdate(_ menu: NSMenu) {
        loginMenuItem?.state = opensAtLogin ? .on : .off
        // Development builds carry no update-signing key and never update: hide both items.
        let updates = Bundle.main.object(forInfoDictionaryKey: "SUPublicEDKey") != nil
        updateMenuItem?.isHidden = !updates
        autoUpdateMenuItem?.isHidden = !updates
        autoUpdateMenuItem?.state =
            updaterController.updater.automaticallyChecksForUpdates ? .on : .off
    }

    // --- Updates (Sparkle) ----------------------------------------------------------------
    //
    // Sparkle checks the appcast on the website at most once a day (its own scheduler; no
    // other standing work). A menu-bar app shouldn't throw a window over whatever you're
    // doing, so a *scheduled* check that finds an update only badges the menu-bar icon and
    // renames the menu item ("gentle reminders"); choosing it shows Sparkle's window.

    @objc func toggleAutomaticChecks() {
        let updater = updaterController.updater
        updater.automaticallyChecksForUpdates.toggle()
    }

    /// For testing a local appcast: `defaults write <bundle id> updateFeedOverride <url>`.
    /// Updates are still only accepted with a valid EdDSA signature.
    func feedURLString(for updater: SPUUpdater) -> String? {
        UserDefaults.standard.string(forKey: "updateFeedOverride")
    }

    var supportsGentleScheduledUpdateReminders: Bool { true }

    func standardUserDriverShouldHandleShowingScheduledUpdate(
        _ update: SUAppcastItem, andInImmediateFocus immediateFocus: Bool
    ) -> Bool {
        immediateFocus
    }

    func standardUserDriverWillHandleShowingUpdate(
        _ handleShowingUpdate: Bool, forUpdate update: SUAppcastItem, state: SPUUserUpdateState
    ) {
        if handleShowingUpdate {
            NSApp.activate(ignoringOtherApps: true)  // an accessory app's windows open behind
        } else {
            updateMenuItem?.title = "Update available: \(update.displayVersionString)…"
            updateAvailable = true
        }
    }

    func standardUserDriverDidReceiveUserAttention(forUpdate update: SUAppcastItem) {
        clearUpdateBadge()
    }

    func standardUserDriverWillFinishUpdateSession() { clearUpdateBadge() }

    func clearUpdateBadge() {
        updateMenuItem?.title = "Check for Updates…"
        updateAvailable = false
    }

    @objc func showAbout() {
        let credits = NSAttributedString(
            string: "A daily tear-off calendar for your desktop. Tear yesterday's sheet "
                + "each morning to reveal today.\n\nThirukkural text: Project Madurai; "
                + "English by G. U. Pope, W. H. Drew and J. Lazarus (1886). Marcus Aurelius "
                + "tr. George Long; Seneca tr. R. M. Gummere; Tao Te Ching tr. James Legge. "
                + "Date typeface under the SIL Open Font License; three.js under the MIT "
                + "License.",
            attributes: [
                .font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize),
                .foregroundColor: NSColor.secondaryLabelColor,
            ])
        NSApp.activate(ignoringOtherApps: true)
        NSApp.orderFrontStandardAboutPanel(options: [.credits: credits])
    }

    /// A menu-bar-only app has no Dock icon, so on the very first launch point at the
    /// menu-bar icon once, and offer Open at Login there.
    func showWelcomeOnce() {
        let defaults = UserDefaults.standard
        guard !defaults.bool(forKey: "welcomed"), let button = statusItem.button else { return }
        defaults.set(true, forKey: "welcomed")
        let label = NSTextField(
            wrappingLabelWithString:
                "Tear Off Calendar lives here in the menu bar. Click the icon with "
                + "today's date to bring it back after you hide it.")
        label.preferredMaxLayoutWidth = 260
        let login = NSButton(
            checkboxWithTitle: "Open at login", target: self, action: #selector(welcomeLogin(_:)))
        login.state = opensAtLogin ? .on : .off
        let stack = NSStackView(views: [label, login])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 10
        stack.edgeInsets = NSEdgeInsets(top: 14, left: 16, bottom: 14, right: 16)
        let controller = NSViewController()
        controller.view = stack
        let popover = NSPopover()
        popover.contentViewController = controller
        popover.behavior = .transient
        // Wait a moment so the status item has its final position.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) {
            popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
        }
    }
    @objc func welcomeLogin(_ sender: NSButton) { setOpensAtLogin(sender.state == .on) }
    /// The date may have changed. macOS can post these notifications off the main thread.
    @objc func refresh() {
        DispatchQueue.main.async {
            NSTimeZone.resetSystemTimeZone()
            self.updateMenuBarIcon()
            self.web?.evaluateJavaScript("window.dayleaf?.refresh()")
        }
    }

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
        case "fit": fitContent()
        case "ready":
            fitContent()
            reportLoginItem()
        case "login": setOpensAtLogin((body["value"] as? Bool) ?? false)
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
