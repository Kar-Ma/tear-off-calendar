// Tear Off Calendar: a small AppKit shell around the offline web renderer.
//
// Responsibilities: menu-bar app (no Dock icon), a transparent borderless window that can
// sit at the back of the desktop or in front of app windows, persistence of the renderer's state in UserDefaults, window
// dragging, trackpad haptics during a tear, and telling the renderer when the date may
// have changed (wake, midnight, clock change). Also: Open at Login, the About panel and a
// one-time hint pointing at the menu-bar icon. Internal names still say "Dayleaf"; the
// release bundle id copies the prototype's preferences once (see migratePrototypeDefaults).
import Cocoa
import SceneKit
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

// MARK: a sheet in motion, drawn across the whole screen
//
// The calendar's window is only as large as the calendar, so a sheet drawn inside it was
// cut off at its edge: while you pulled it, and when it fell (owner, 22 Dec 2026). The
// paper stays the page's: src/tear.js runs the same simulation as ever. Only the drawing
// moves. When a sheet is grabbed, the page sends its picture once ('fall' with `png`),
// then the positions of the paper's grid points every frame (`pos`). FallOverlay draws
// that mesh with SceneKit in a clear, click-through window that covers the calendar's
// screen, with the camera and the shading of src/tear-view.js, so the sheet looks the
// same on either side of the hand-over. When a sheet's first frame is on screen the page
// is told (`window.dayleaf.fallShown`) and stops drawing that sheet in the window. Two
// sheets can be up at once: the one in hand and the one still falling.
//
// Zero idle: the overlay exists only while a sheet is in motion (from a grab until the
// sheet lies still again or is out of sight), it redraws only when a frame arrives, and
// it has no timers. If the page goes away (hidden, reloaded, crashed) it is closed.
final class FallOverlay: NSObject, SCNSceneRendererDelegate {

    /// One sheet of paper: a front that shows its picture and a plain back.
    private final class Sheet {
        let node = SCNNode()
        let front = SCNNode()
        let back = SCNNode()
        let frontMaterial = SCNMaterial()
        let backMaterial = SCNMaterial()
        var grid = (cols: 0, rows: 0)
        var triangles: SCNGeometryElement?
        var coordinates: SCNGeometrySource?
        var frames = 0
        var announced = false
    }

    private let window: NSWindow
    private let view: SCNView
    private var sheets: [Int: Sheet] = [:]
    private weak var calendar: NSWindow?
    private let screenFrame: NSRect
    private let cameraNode = SCNNode()
    /// The calendar window's top-left corner in the overlay's coordinates (y up), and the
    /// calendar frame it and the camera were worked out for.
    private var pageOrigin = CGPoint.zero
    private var aimedAt = NSRect.zero
    private var shownOnce = false
    private let whenShown: (Int) -> Void

    var isEmpty: Bool { sheets.isEmpty }

    /// The paper's shading, as in src/tear-view.js: matte, normalised so that a flat
    /// sheet facing the viewer keeps the picture's own colours, with a plain paper back.
    /// SceneKit shades in linear light and the page in sRGB values, hence the powers.
    /// Each side gets its own text, so nothing has to be passed to the shader.
    private static func shading(front: Bool) -> String {
        """
        #pragma body
        if (_output.color.a < 0.5) { discard_fragment(); }
        float3 L = normalize(float3(-0.35, 0.5, 0.8));
        float3 n = normalize(_surface.normal) * \(front ? "1.0" : "-1.0");
        float shade = clamp(1.0 + 0.5 * (dot(n, L) - L.z), 0.78, 1.06);
        float3 paper = \(front ? "_output.color.rgb" : "pow(float3(0.945, 0.878, 0.79), float3(2.2))");
        _output.color = float4(paper * pow(shade, 2.2), 1.0);
        """
    }

    init(above calendar: NSWindow, on screen: NSScreen, whenShown: @escaping (Int) -> Void) {
        self.calendar = calendar
        self.whenShown = whenShown
        screenFrame = screen.frame
        window = NSWindow(
            contentRect: screen.frame, styleMask: .borderless, backing: .buffered, defer: false)
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = false
        window.ignoresMouseEvents = true
        window.isReleasedWhenClosed = false
        window.level = calendar.level
        window.collectionBehavior = calendar.collectionBehavior.union([.ignoresCycle, .transient])
        view = SCNView(frame: NSRect(origin: .zero, size: screen.frame.size))
        view.backgroundColor = .clear
        view.antialiasingMode = .multisampling4X
        view.autoenablesDefaultLighting = false
        view.rendersContinuously = false
        window.contentView = view
        super.init()

        cameraNode.camera = SCNCamera()
        let scene = SCNScene()
        scene.rootNode.addChildNode(cameraNode)
        view.scene = scene
        view.pointOfView = cameraNode
        view.delegate = self
        aim()
    }

    /// Lines the overlay up with the calendar window, again if that has moved. The page's
    /// camera (tear-view.js) has 30° of view over the web view's height and looks straight
    /// at the middle of the calendar window, where the z = 0 plane maps one to one onto
    /// points. The overlay is larger than that window and not centred on it, so the same
    /// eye needs an off-centre frustum.
    private func aim() {
        guard let frame = calendar?.frame, frame != aimedAt else { return }
        aimedAt = frame
        let size = screenFrame.size
        pageOrigin = CGPoint(x: frame.minX - screenFrame.minX, y: frame.maxY - screenFrame.minY)
        let eye = CGPoint(x: frame.midX - screenFrame.minX, y: frame.midY - screenFrame.minY)
        let distance = frame.height / 2 / tan(15 * .pi / 180)
        let near: CGFloat = 20
        let far = distance + 4000
        let left = -eye.x * near / distance
        let right = (size.width - eye.x) * near / distance
        let bottom = -eye.y * near / distance
        let top = (size.height - eye.y) * near / distance
        var projection = SCNMatrix4Identity
        projection.m11 = 2 * near / (right - left)
        projection.m22 = 2 * near / (top - bottom)
        projection.m31 = (right + left) / (right - left)
        projection.m32 = (top + bottom) / (top - bottom)
        projection.m33 = -(far + near) / (far - near)
        projection.m34 = -1
        projection.m43 = -2 * far * near / (far - near)
        projection.m44 = 0
        cameraNode.camera?.projectionTransform = projection
        cameraNode.position = SCNVector3(eye.x, eye.y, distance)
    }

    /// A sheet has been grabbed: its picture, once.
    func add(id: Int, image: CGImage) {
        let sheet = Sheet()
        for (material, isFront) in [(sheet.frontMaterial, true), (sheet.backMaterial, false)] {
            material.lightingModel = .constant
            material.diffuse.contents = image
            material.diffuse.mipFilter = .linear
            material.diffuse.maxAnisotropy = 4
            material.isDoubleSided = false
            material.cullMode = isFront ? .back : .front
            material.shaderModifiers = [.fragment: FallOverlay.shading(front: isFront)]
        }
        sheet.node.addChildNode(sheet.front)
        sheet.node.addChildNode(sheet.back)
        view.scene?.rootNode.addChildNode(sheet.node)
        sheets[id] = sheet
        raise()
    }

    /// One frame of a sheet: grid points in sheet coordinates (x right, y down, z towards
    /// the viewer), with the sheet's top-left corner at (left, top) in the web view.
    /// `inFront` is the torn-off sheet, which passes in front of the one on the pad.
    func update(
        id: Int, left: CGFloat, top: CGFloat, cols: Int, rows: Int, pos: [NSNumber], inFront: Bool
    ) {
        let nx = cols + 1
        let count = nx * (rows + 1)
        guard let sheet = sheets[id], cols > 0, rows > 0, pos.count == count * 3 else { return }
        aim()
        if sheet.grid != (cols, rows) {
            sheet.grid = (cols, rows)
            var index: [Int32] = []
            var uv: [CGPoint] = []
            for iy in 0...rows {
                for ix in 0...cols {
                    uv.append(CGPoint(x: CGFloat(ix) / CGFloat(cols), y: CGFloat(iy) / CGFloat(rows)))
                    guard ix < cols, iy < rows else { continue }
                    let a = Int32(iy * nx + ix)  // top left; b top right, c and d below them
                    let (b, c, d) = (a + 1, a + Int32(nx), a + Int32(nx) + 1)
                    index += [a, c, d, a, d, b]  // anticlockwise seen from the front
                }
            }
            sheet.triangles = SCNGeometryElement(indices: index, primitiveType: .triangles)
            sheet.coordinates = SCNGeometrySource(textureCoordinates: uv)
        }
        guard let triangles = sheet.triangles, let coordinates = sheet.coordinates else { return }

        var points = [SIMD3<Float>](repeating: .zero, count: count)
        for i in 0..<count {
            points[i] = SIMD3(
                Float(pageOrigin.x + left) + pos[i * 3].floatValue,
                Float(pageOrigin.y - top) - pos[i * 3 + 1].floatValue,
                pos[i * 3 + 2].floatValue)
        }
        // Smooth normals: each grid point takes the sum of its triangles' normals.
        var normals = [SIMD3<Float>](repeating: .zero, count: count)
        for iy in 0..<rows {
            for ix in 0..<cols {
                let a = iy * nx + ix
                let (b, c, d) = (a + 1, a + nx, a + nx + 1)
                let first = simd_cross(points[c] - points[a], points[d] - points[a])
                let second = simd_cross(points[d] - points[a], points[b] - points[a])
                normals[a] += first + second
                normals[c] += first
                normals[d] += first + second
                normals[b] += second
            }
        }
        let geometry = { (material: SCNMaterial) -> SCNGeometry in
            let g = SCNGeometry(
                sources: [
                    SCNGeometrySource(vertices: points.map { SCNVector3($0) }),
                    SCNGeometrySource(normals: normals.map { SCNVector3(simd_normalize($0)) }),
                    coordinates,
                ], elements: [triangles])
            g.materials = [material]
            return g
        }
        sheet.front.geometry = geometry(sheet.frontMaterial)
        sheet.back.geometry = geometry(sheet.backMaterial)
        // Two flat sheets would share a plane: the torn-off one sits a hair nearer.
        sheet.node.position.z = inFront ? 1.5 : 0
        sheet.frames += 1
        if !shownOnce {
            shownOnce = true
            window.orderFrontRegardless()
        }
    }

    /// Puts the overlay back above the calendar. A click on the calendar brings its window
    /// to the front of its level, above an overlay that is already up (a sheet still
    /// falling): the next sheet grabbed was then drawn behind the calendar, under the
    /// sheet below it (owner, 24 Dec 2026). Called after every mouse-down on the calendar
    /// and when a sheet is added.
    func raise() {
        guard shownOnce, let calendar = calendar else { return }
        window.order(.above, relativeTo: calendar.windowNumber)
    }

    /// The sheet lies still again or is out of sight.
    func remove(id: Int) {
        guard let sheet = sheets.removeValue(forKey: id) else { return }
        sheet.node.removeFromParentNode()
    }

    /// Called on SceneKit's render thread after each frame it draws.
    func renderer(_ renderer: SCNSceneRenderer, didRenderScene scene: SCNScene, atTime time: TimeInterval) {
        DispatchQueue.main.async { [self] in
            for (id, sheet) in sheets where sheet.frames > 0 && !sheet.announced {
                sheet.announced = true
                whenShown(id)
            }
        }
    }

    func close() {
        view.delegate = nil
        window.orderOut(nil)
        window.close()
    }
}
// MARK: end of the screen-wide overlay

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
    /// More places that drag the window (owner, 24 Dec 2026): the top of the board, or the
    /// top of the stack of sheets when the board is off. Same coordinates as the header.
    var dragAreas: [NSRect] = []
    /// The resize grips at the board's corners (owner, 24 Dec 2026), reported by the page
    /// with the header: where each is, in the same coordinates, and which corner it is
    /// ("nw", "ne", "sw", "se"). The window has no frame to grab and is clear around the
    /// board, so a mouse-down on a grip resizes the window here, synchronously, like the
    /// header's drag. `resizeSlope` is how much taller the calendar gets per point of
    /// width, so the window keeps the calendar's proportions while the page catches up.
    var grips: [(rect: NSRect, corner: String)] = []
    var resizeSlope: CGFloat = 1.15
    var resizing = false
    /// The window's width before the board was turned over, when turning it had to make
    /// the window wider (see `turn`).
    var widthBeforeTurn: CGFloat?
    let widthLimits: ClosedRange<CGFloat> = 440...1200
    var mouseMonitor: Any?
    var loginMenuItem: NSMenuItem?
    var calendarMenuItem: NSMenuItem?
    var depthMenuItem: NSMenuItem?
    /// Sparkle (docs/RELEASE.md). Started only when the build carries an update-signing key
    /// (SUPublicEDKey), so development builds never check for updates.
    var updaterController: SPUStandardUpdaterController!
    var updateMenuItem: NSMenuItem?
    var autoUpdateMenuItem: NSMenuItem?
    /// Up only while a sheet is in motion (see FallOverlay).
    var fallOverlay: FallOverlay?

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
        window.minSize = NSSize(width: widthLimits.lowerBound, height: 380)
        window.maxSize = NSSize(width: widthLimits.upperBound, height: 1600)
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.setFrameAutosaveName("DayleafCalendar")
        if let screen = window.screen, !screen.visibleFrame.intersects(window.frame) {
            window.center()
        }
        // A fresh install starts at the back, on the desktop (owner, 28 Dec 2026); `level` in
        // src/state.js has the same default.
        applyLevel(UserDefaults.standard.string(forKey: "windowLevel") ?? "desktop")
        buildMenus()

        mouseMonitor = NSEvent.addLocalMonitorForEvents(matching: .leftMouseDown) {
            [weak self] event in
            guard let self = self, event.window === self.window,
                let content = self.window.contentView
            else { return event }
            let p = event.locationInWindow
            let point = NSPoint(x: p.x, y: content.bounds.height - p.y)  // top-left origin
            // This click brings the calendar to the front: keep a sheet in motion above it.
            DispatchQueue.main.async { self.fallOverlay?.raise() }
            if let grip = self.grips.first(where: { $0.rect.contains(point) }) {
                self.resize(from: grip.corner)
                return nil
            }
            guard content.bounds.contains(p),
                point.y < self.dragHeight || self.dragAreas.contains(where: { $0.contains(point) }),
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
        // The calendar has no Hide button of its own (owner, 26 Dec 2026): this item hides it
        // while it is showing and shows it otherwise (titled in menuNeedsUpdate).
        item("Hide calendar", #selector(toggleCalendar))
        calendarMenuItem = menu.items.last
        // One slot whose title flips with the state (titled in menuNeedsUpdate).
        item("Bring to front", #selector(toggleDepth))
        depthMenuItem = menu.items.last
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
    @objc func toggleCalendar() {
        guard window.isVisible else { return showCalendar() }
        window.orderOut(nil)
        closeFallOverlay()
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
        calendarMenuItem?.title = window.isVisible ? "Hide calendar" : "Show calendar"
        depthMenuItem?.title = inFront ? "Send to back" : "Bring to front"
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
        // At the back, the calendar may open behind whatever is on screen: say so.
        let label = NSTextField(
            wrappingLabelWithString:
                (inFront
                    ? "Tear Off Calendar lives here in the menu bar. Click the icon with "
                        + "today's date to send it to the back or hide it."
                    : "Tear Off Calendar is on your desktop, behind your windows. Click the "
                        + "icon with today's date here to bring it to the front, send it "
                        + "back or hide it."))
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

    /// The calendar is in one of two places (owner, 28 Dec 2026, as in his Lucky Dangle): at
    /// the back, on the desktop just above the icons and behind every app window, or in
    /// front of them. The ordinary window level of older versions reads as the back.
    var inFront: Bool { UserDefaults.standard.string(forKey: "windowLevel") == "floating" }

    func applyLevel(_ level: String) {
        let front = level == "floating"
        if front {
            window.level = .floating
            window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        } else {
            window.level = NSWindow.Level(
                rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
            window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        }
        UserDefaults.standard.set(front ? "floating" : "desktop", forKey: "windowLevel")
        if front, window.isVisible { window.orderFrontRegardless() }
    }

    /// Send to back / bring to front, from the menu-bar menu. The page keeps the level in
    /// its saved state and shows it on its own button, so tell it.
    @objc func toggleDepth() {
        let level = inFront ? "desktop" : "floating"
        applyLevel(level)
        if level == "floating", !window.isVisible { showCalendar() }
        web.evaluateJavaScript("window.dayleaf?.levelChanged('\(level)')")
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
        case "fall": if let value = body["value"] as? [String: Any] { fall(value) }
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
                dragAreas = (region["areas"] as? [[Any]] ?? []).compactMap { r in
                    r.count == 4
                        ? NSRect(x: num(r[0]), y: num(r[1]), width: num(r[2]), height: num(r[3]))
                        : nil
                }
                grips = (region["grips"] as? [[Any]] ?? []).compactMap { g in
                    guard g.count == 5, let corner = g[4] as? String else { return nil }
                    return (
                        NSRect(x: num(g[0]), y: num(g[1]), width: num(g[2]), height: num(g[3])),
                        corner
                    )
                }
                if let slope = (region["slope"] as? NSNumber)?.doubleValue, slope > 0.2, slope < 5 {
                    resizeSlope = CGFloat(slope)
                }
            }
        case "haptic": haptic(body["value"] as? String ?? "tick")
        case "level": if let level = body["value"] as? String { applyLevel(level) }
        case "reset": resetPosition()
        case "fit": fitContent()
        case "turn": turn((body["value"] as? Bool) ?? false)
        case "ready":
            closeFallOverlay()  // a reloaded page knows nothing of the sheets it had up
            fitContent()
            reportLoginItem()
        case "login": setOpensAtLogin((body["value"] as? Bool) ?? false)
        default: break
        }
    }

    /// One message about a sheet in motion (see FallOverlay): its picture when it is
    /// grabbed, then its shape every frame, then `end`.
    func fall(_ value: [String: Any]) {
        guard let id = (value["id"] as? NSNumber)?.intValue else { return }
        func num(_ key: String) -> CGFloat { CGFloat((value[key] as? NSNumber)?.doubleValue ?? 0) }
        if let png = value["png"] as? String {
            guard window.isVisible, let screen = window.screen,
                let comma = png.firstIndex(of: ","),
                let data = Data(base64Encoded: String(png[png.index(after: comma)...])),
                let image = NSImage(data: data)?.cgImage(
                    forProposedRect: nil, context: nil, hints: nil)
            else { return }
            if fallOverlay == nil {
                // Where the screen ends, in the page's coordinates (y down from the web
                // view's top): a sheet is out of sight once all of it is below this.
                let floor = window.frame.maxY - screen.frame.minY + 20
                fallOverlay = FallOverlay(above: window, on: screen) { [weak self] shown in
                    self?.web.evaluateJavaScript("window.dayleaf.fallShown(\(shown), \(floor))")
                }
            }
            fallOverlay?.add(id: id, image: image)
        } else if let overlay = fallOverlay {
            if value["end"] != nil {
                overlay.remove(id: id)
                if overlay.isEmpty { closeFallOverlay() }
            } else if let pos = value["pos"] as? [NSNumber] {
                overlay.update(
                    id: id, left: num("left"), top: num("top"),
                    cols: (value["cols"] as? NSNumber)?.intValue ?? 0,
                    rows: (value["rows"] as? NSNumber)?.intValue ?? 0, pos: pos,
                    inFront: (value["front"] as? Bool) ?? false)
            }
        }
    }

    func closeFallOverlay() {
        fallOverlay?.close()
        fallOverlay = nil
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

    /// A grip at the board's `corner` was pressed: follow the mouse until it is let go,
    /// resizing the window around the opposite corner. The width follows the pointer
    /// (or the height, whichever was dragged further) and the height follows the width by
    /// `resizeSlope`, so the calendar keeps its proportions; the page fills the window's
    /// width. It can't grow past the screen. AppKit's own resizing isn't used: the window
    /// has no frame, and its edges are clear, well outside the board.
    func resize(from corner: String) {
        let start = NSEvent.mouseLocation
        let from = window.frame
        let slope = resizeSlope
        let east = corner.hasSuffix("e")
        let south = corner.hasPrefix("s")
        let screen = (window.screen ?? NSScreen.main)?.visibleFrame ?? from
        // How wide it may get before the calendar is taller or wider than the screen.
        let room = from.width + max(0, screen.height - 30 - from.height) / slope
        let widest = max(
            widthLimits.lowerBound, min(widthLimits.upperBound, screen.width, room))
        resizing = true
        window.trackEvents(
            matching: [.leftMouseDragged, .leftMouseUp], timeout: .infinity, mode: .eventTracking
        ) { [self] event, stop in
            guard let event = event, event.type == .leftMouseDragged else {
                stop.pointee = true
                return
            }
            let now = NSEvent.mouseLocation
            let across = (now.x - start.x) * (east ? 1 : -1)
            let down = (now.y - start.y) * (south ? -1 : 1) / slope
            let grow = abs(across) > abs(down) ? across : down
            let width = min(widest, max(widthLimits.lowerBound, from.width + grow)).rounded()
            let height = (from.height + (width - from.width) * slope).rounded()
            window.setFrame(
                NSRect(
                    x: east ? from.minX : from.maxX - width,
                    y: south ? from.maxY - height : from.minY,
                    width: width, height: height),
                display: true)
        }
        resizing = false
        fitContent()  // the page's real height at the new width, to the point
    }

    /// The board was turned over to its back, where the settings are printed, or to the
    /// front again. The back keeps the size it was designed at so its print stays
    /// readable (owner, 24 Dec 2026): a calendar that was made smaller gets the default
    /// width for as long as it is turned, around the same middle, and its own width back
    /// afterwards. The height follows the page either way (without the board the front is
    /// shorter than the back).
    func turn(_ on: Bool) {
        let screen = (window.screen ?? NSScreen.main)?.visibleFrame ?? window.frame
        var f = window.frame
        var width = f.width
        if on {
            let readable = min(680, screen.width)
            if f.width < readable {
                widthBeforeTurn = f.width
                width = readable
            }
        } else if let before = widthBeforeTurn {
            widthBeforeTurn = nil
            width = before
        }
        if width != f.width {
            // Roughly the right height at once; fitContent() makes it exact.
            let height = min(screen.height - 30, (f.height * width / f.width).rounded())
            f = NSRect(x: f.midX - width / 2, y: f.maxY - height, width: width, height: height)
            f.origin.x = max(screen.minX, min(f.origin.x, screen.maxX - width))
            window.setFrame(f, display: true)
        }
        fitContent()
    }

    func fitContent() {
        guard !resizing else { return }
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
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        closeFallOverlay()
        webView.reload()
    }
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
