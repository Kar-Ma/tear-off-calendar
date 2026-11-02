import Cocoa
import WebKit

final class CalendarWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}
final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate {
    var window: CalendarWindow!
    var web: WKWebView!
    var statusItem: NSStatusItem!
    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "dayleaf")
        if let saved = UserDefaults.standard.string(forKey: "calendarState"), let bytes = try? JSONSerialization.data(withJSONObject: [saved]), let encoded = String(data: bytes, encoding: .utf8) {
            config.userContentController.addUserScript(WKUserScript(source: "window.DAYLEAF_STATE = \(encoded)[0];", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        web = WKWebView(frame: .zero, configuration: config)
        web.setValue(false, forKey: "drawsBackground")
        web.navigationDelegate = self
        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0,y: 0,width: 1200,height: 900)
        let width: CGFloat = min(680, screen.width - 80)
        let height: CGFloat = min(880, screen.height - 40)
        window = CalendarWindow(contentRect: NSRect(x:screen.midX-width/2,y:screen.maxY-height-20,width:width,height:height), styleMask: [.borderless,.resizable], backing: .buffered, defer: false)
        window.title = "Tear Off Your Calendar"
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = false
        window.contentView = web
        window.minSize = NSSize(width: 440,height: 380)
        window.maxSize = NSSize(width: 1000,height: 1600)
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.setFrameAutosaveName("DayleafCalendar")
        if let screen = window.screen, !screen.visibleFrame.intersects(window.frame) { window.center() }
        applyLevel(UserDefaults.standard.string(forKey: "windowLevel") ?? "normal")
        let menu = NSMenu()
        let show = NSMenuItem(title:"Show calendar",action:#selector(showCalendar),keyEquivalent: ""); show.target = self; menu.addItem(show)
        let settings = NSMenuItem(title:"Settings",action:#selector(showSettings),keyEquivalent: ","); settings.target = self; menu.addItem(settings)
        let reset = NSMenuItem(title:"Reset position",action:#selector(resetPosition),keyEquivalent: ""); reset.target = self; menu.addItem(reset)
        menu.addItem(.separator())
        let quit = NSMenuItem(title:"Quit Tear Off Your Calendar",action:#selector(quit),keyEquivalent: "q"); quit.target = self; menu.addItem(quit)
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        statusItem.button?.image = NSImage(systemSymbolName:"calendar",accessibilityDescription:"Tear Off Your Calendar")
        statusItem.menu = menu
        let mainMenu = NSMenu(); let root = NSMenuItem(); mainMenu.addItem(root); root.submenu = menu.copy() as? NSMenu; NSApp.mainMenu = mainMenu
        guard let rootURL = Bundle.main.resourceURL?.appendingPathComponent("web"), FileManager.default.fileExists(atPath: rootURL.appendingPathComponent("index.html").path) else { showError("Calendar files are missing."); return }
        web.loadFileURL(rootURL.appendingPathComponent("index.html"), allowingReadAccessTo:rootURL)
        showCalendar()
        NSWorkspace.shared.notificationCenter.addObserver(self,selector:#selector(wake),name:NSWorkspace.didWakeNotification,object:nil)
    }
    func showError(_ text:String) { let alert = NSAlert();alert.messageText="Tear Off Your Calendar couldn't start";alert.informativeText=text;alert.runModal() }
    @objc func showCalendar(){ window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps:true) }
    @objc func showSettings(){showCalendar();web.evaluateJavaScript("window.dayleaf?.showSettings()")}
    @objc func resetPosition(){window.center();showCalendar()}
    @objc func quit(){NSApp.terminate(nil)}
    @objc func wake(){web.evaluateJavaScript("window.dayleaf?.refresh()")}
    func windowShouldClose(_ sender:NSWindow)->Bool {sender.orderOut(nil);return false}
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {false}
    func applyLevel(_ level:String){
        if level == "desktop" {window.level = NSWindow.Level(rawValue:Int(CGWindowLevelForKey(.desktopIconWindow))+1);window.collectionBehavior=[.canJoinAllSpaces,.stationary,.ignoresCycle]}
        else if level == "floating" {window.level = .floating;window.collectionBehavior=[.canJoinAllSpaces,.fullScreenAuxiliary]}
        else {window.level = .normal;window.collectionBehavior=[]}
        UserDefaults.standard.set(level,forKey:"windowLevel")
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage){
        guard message.frameInfo.isMainFrame, let body = message.body as? [String:Any],let action = body["action"] as? String else{return}
        switch action {
        case "save": if let value = body["value"] as? String {UserDefaults.standard.set(value,forKey:"calendarState")}
        case "hide": window.orderOut(nil)
        case "drag": if let event = NSApp.currentEvent {window.performDrag(with:event)}
        case "level": if let level = body["value"] as? String {applyLevel(level)}
        case "reset": resetPosition()
        case "fit", "ready": fitContent()
        default:break
        }
    }
    func fitContent(){web.evaluateJavaScript("Math.ceil(document.body.getBoundingClientRect().height)") { [weak self] value,error in
        guard let self=self,let h=value as? Double else{return}
        let maxH=(self.window.screen ?? NSScreen.main)?.visibleFrame.height ?? 900
        var f=self.window.frame;let newH=min(maxH-30,max(400,CGFloat(h)+12));f.origin.y += f.height-newH;f.size.height=newH
        self.window.setFrame(f,display:true,animate:false)
    }}
    func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        if let url=navigationAction.request.url, navigationAction.navigationType == .linkActivated, ["https","http"].contains(url.scheme ?? "") {NSWorkspace.shared.open(url);decisionHandler(.cancel);return}
        decisionHandler(.allow)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){webView.reload()}
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){showError(error.localizedDescription)}
}
let application=NSApplication.shared
let delegate=AppDelegate()
application.delegate=delegate
application.run()
