// Runs a check in Apple's own WebKit, in a window nobody sees and without sound.
//   webkit <address> <file.js> <folder for pictures>
// Lines that start with "//-" are orders to this program: size W H, snap NAME, reload, wait MS. What is between them runs in the page.
import WebKit; import AppKit
@MainActor final class Runner: NSObject, WKNavigationDelegate {
  let w: WKWebView, win: NSWindow, out: String; var loaded: CheckedContinuation<Void, Never>?
  init(out: String) {
    let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent(); c.mediaTypesRequiringUserActionForPlayback = []
    w = WKWebView(frame: .init(x: 0, y: 0, width: 402, height: 874), configuration: c); self.out = out
    win = NSWindow(contentRect: w.frame, styleMask: .borderless, backing: .buffered, defer: false); super.init()
    // Only for checks: full speed though hidden, silence, and service workers, which apps otherwise have to declare.
    for (o, s) in [(w as NSObject, "_setWindowOcclusionDetectionEnabled:"), (w, "_setPageMuted:"), (c.preferences, "_setServiceWorkerEntitlementDisabledForTesting:")] as [(NSObject, String)] {
      let sel = NSSelectorFromString(s); guard o.responds(to: sel) else { print("no \(s)"); continue }
      if s.contains("Muted") { typealias F = @convention(c) (NSObject, Selector, Int) -> Void; unsafeBitCast(o.method(for: sel), to: F.self)(o, sel, 1) }
      else { typealias F = @convention(c) (NSObject, Selector, Bool) -> Void; unsafeBitCast(o.method(for: sel), to: F.self)(o, sel, !s.contains("Occlusion")) }
    }
    w.navigationDelegate = self; win.contentView = w; win.setFrameOrigin(.init(x: -5000, y: -5000)); win.orderBack(nil)
  }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { loaded?.resume(); loaded = nil }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { print("LOAD FAILED \(e.localizedDescription)"); loaded?.resume(); loaded = nil }
  func open(_ u: URL) async { await withCheckedContinuation { c in loaded = c; w.load(URLRequest(url: u)) } }
  func js(_ s: String) async -> Bool {
    do { if let r = try await w.callAsyncJavaScript(s, arguments: [:], contentWorld: .page), !(r is NSNull) { print(r) }; return true }
    catch { print("FAILED \((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error) line \((error as NSError).userInfo["WKJavaScriptExceptionLineNumber"] ?? "?")"); return false }
  }
  func run(_ address: URL, _ script: String, _ helpers: String) async -> Bool {
    await open(address); var part = "", good = true
    func flush() async { if !part.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { if !(await js(helpers + "\n" + part)) { good = false } }; part = "" }
    for l in script.components(separatedBy: "\n") {
      guard l.hasPrefix("//- ") else { part += l + "\n"; continue }
      await flush(); if !good { return false }; let a = l.dropFirst(4).split(separator: " ").map(String.init)
      switch a[0] {
      case "size": win.setContentSize(.init(width: Double(a[1])!, height: Double(a[2])!)); try? await Task.sleep(for: .milliseconds(250))
      case "wait": try? await Task.sleep(for: .milliseconds(Int(a[1])!))
      case "reload": await open(address)
      case "snap":
        let c = WKSnapshotConfiguration(); c.afterScreenUpdates = true; c.snapshotWidth = NSNumber(value: Double(w.frame.width))
        if let i = try? await w.takeSnapshot(configuration: c), let t = i.tiffRepresentation, let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: "\(out)/\(a[1]).png")) } else { print("no picture \(a[1])") }
      default: print("what is \(l)?")
      }
    }
    await flush(); return good
  }
}
let args = CommandLine.arguments, app = NSApplication.shared; app.setActivationPolicy(.prohibited); setbuf(stdout, nil)
// The passcode of the live site comes from the environment, so that it is in no file.
let script = try! String(contentsOfFile: args[2], encoding: .utf8).replacingOccurrences(of: "__KEY__", with: ProcessInfo.processInfo.environment["SETLIST_KEY"] ?? ""), helpers = try! String(contentsOfFile: URL(fileURLWithPath: args[2]).deletingLastPathComponent().appending(path: "helpers.js").path, encoding: .utf8)
Task { @MainActor in let good = await Runner(out: args[3]).run(URL(string: args[1])!, script, helpers); print(good ? "DONE" : "DONE, WITH FAILURES"); exit(good ? 0 : 1) }
Task { try? await Task.sleep(for: .seconds(110)); print("TOOK TOO LONG"); exit(2) }
app.run()
