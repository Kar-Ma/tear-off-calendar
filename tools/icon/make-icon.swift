// Draws the app icon (a tear-off pad on cardboard, with the calendar's own date typeface)
// and writes assets/AppIcon.icns. Run with: tools/icon/make-icon.sh
// Geometry follows Apple's macOS icon grid: an 824-point body centred on a 1024 canvas.
import AppKit
import CoreText

let args = CommandLine.arguments
let fontURL = URL(fileURLWithPath: args[1])
let outPNG = URL(fileURLWithPath: args[2])
CTFontManagerRegisterFontsForURL(fontURL as CFURL, .process, nil)
let fontName =
    ((CTFontManagerCreateFontDescriptorsFromURL(fontURL as CFURL) as? [CTFontDescriptor])?.first)
    .flatMap { CTFontDescriptorCopyAttribute($0, kCTFontNameAttribute) as? String } ?? "Helvetica-Bold"

let S: CGFloat = 1024
let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: Int(S), pixelsHigh: Int(S), bitsPerSample: 8,
    samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
    bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let g = NSGraphicsContext.current!.cgContext

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> CGColor {
    CGColor(
        srgbRed: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255,
        blue: CGFloat(hex & 255) / 255, alpha: a)
}

// Body: printed cardboard.
let body = CGRect(x: 100, y: 100, width: 824, height: 824)
let bodyPath = CGPath(roundedRect: body, cornerWidth: 185, cornerHeight: 185, transform: nil)
g.saveGState()
g.setShadow(offset: CGSize(width: 0, height: -12), blur: 28, color: rgb(0x000000, 0.28))
g.addPath(bodyPath)
g.setFillColor(rgb(0xc79f68))
g.fillPath()
g.restoreGState()
g.saveGState()
g.addPath(bodyPath)
g.clip()
let board = CGGradient(
    colorsSpace: CGColorSpace(name: CGColorSpace.sRGB),
    colors: [rgb(0xe2c48f), rgb(0xc49a5f)] as CFArray, locations: [0, 1])!
g.drawLinearGradient(board, start: CGPoint(x: 0, y: 924), end: CGPoint(x: 0, y: 100), options: [])
// Cardboard grain.
var seed: UInt32 = 131
func rnd() -> CGFloat {
    seed = seed &* 1_103_515_245 &+ 12345
    return CGFloat((seed >> 8) & 0xFFFF) / 65535
}
for i in 0..<5000 {
    g.setFillColor(i % 2 == 0 ? rgb(0x3e2a10, 0.10) : rgb(0xfff7da, 0.16))
    g.fill(CGRect(x: 100 + rnd() * 824, y: 100 + rnd() * 824, width: 1 + CGFloat(i % 3), height: 1.4))
}
g.restoreGState()

// The pad: layered sheet edges under the top sheet.
let pad = CGRect(x: 212, y: 196, width: 600, height: 560)
for i in (1...4).reversed() {
    let r = pad.offsetBy(dx: 0, dy: -CGFloat(i) * 7)
    g.setFillColor(rgb(i % 2 == 0 ? 0xefe6d2 : 0xe4d9c1))
    g.fill(r)
    g.setStrokeColor(rgb(0x8a6a3c, 0.35))
    g.setLineWidth(1.5)
    g.stroke(r)
}
g.saveGState()
g.setShadow(offset: CGSize(width: 0, height: -4), blur: 10, color: rgb(0x2a1a05, 0.25))
g.setFillColor(rgb(0xf7f0e0))
g.fill(pad)
g.restoreGState()

// Big date, in the calendar's own condensed face.
let numeral = NSAttributedString(
    string: "1",
    attributes: [
        .font: NSFont(name: fontName, size: 500) ?? NSFont.boldSystemFont(ofSize: 500),
        .foregroundColor: NSColor(cgColor: rgb(0x1c1712))!,
    ])
let line = CTLineCreateWithAttributedString(numeral)
let bounds = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
g.textPosition = CGPoint(
    x: pad.midX - bounds.width / 2 - bounds.minX, y: 352 - bounds.minY)
CTLineDraw(line, g)

// Reversed weekday strip.
g.setFillColor(rgb(0xc8401f))
g.fill(CGRect(x: pad.minX + 34, y: 236, width: pad.width - 68, height: 58))
g.setFillColor(rgb(0xf7f0e0))
for k in 0..<5 {  // printed "letters" in the strip
    g.fill(CGRect(x: pad.minX + 150 + CGFloat(k) * 64, y: 258, width: 40, height: 14))
}
// A straight rule above the strip, as on the printed sheet.
g.setFillColor(rgb(0x1c1712, 0.85))
g.fill(CGRect(x: pad.minX + 34, y: 312, width: pad.width - 68, height: 5))

// Binding across the top: a strip of torn stubs, then the cardboard header with staples.
let bindTop = pad.maxY + 70
g.setFillColor(rgb(0x2c2219))
g.fill(CGRect(x: pad.minX - 18, y: pad.maxY, width: pad.width + 36, height: 70))
// Torn stub fringe just under the binding.
g.setFillColor(rgb(0xf7f0e0))
var x = pad.minX
let fringe = CGMutablePath()
fringe.move(to: CGPoint(x: pad.minX, y: pad.maxY))
while x < pad.maxX {
    let w = 10 + rnd() * 12
    fringe.addLine(to: CGPoint(x: min(pad.maxX, x + w / 2), y: pad.maxY - 6 - rnd() * 10))
    x += w
    fringe.addLine(to: CGPoint(x: min(pad.maxX, x), y: pad.maxY - 2))
}
fringe.addLine(to: CGPoint(x: pad.maxX, y: pad.maxY))
fringe.closeSubpath()
g.addPath(fringe)
g.setFillColor(rgb(0xece2cc))
g.fillPath()
for sx in [pad.minX + 150, pad.maxX - 150] {
    let staple = CGRect(x: sx - 38, y: pad.maxY + 26, width: 76, height: 16)
    g.setFillColor(rgb(0xc9ccd1))
    g.addPath(CGPath(roundedRect: staple, cornerWidth: 8, cornerHeight: 8, transform: nil))
    g.fillPath()
    g.setFillColor(rgb(0xffffff, 0.6))
    g.fill(CGRect(x: staple.minX + 8, y: staple.maxY - 6, width: staple.width - 16, height: 3))
}
_ = bindTop

// A lifted bottom-right corner, peeking at tomorrow.
let c = CGPoint(x: pad.maxX, y: pad.minY)
let curl = CGMutablePath()
curl.move(to: CGPoint(x: c.x - 150, y: c.y))
curl.addQuadCurve(to: CGPoint(x: c.x, y: c.y + 130), control: CGPoint(x: c.x - 40, y: c.y + 20))
curl.addLine(to: CGPoint(x: c.x, y: c.y))
curl.closeSubpath()
g.addPath(curl)
g.setFillColor(rgb(0xe9dfc8))  // the sheet beneath
g.fillPath()
let flap = CGMutablePath()
flap.move(to: CGPoint(x: c.x - 150, y: c.y))
flap.addQuadCurve(to: CGPoint(x: c.x, y: c.y + 130), control: CGPoint(x: c.x - 40, y: c.y + 20))
flap.addQuadCurve(to: CGPoint(x: c.x - 150, y: c.y), control: CGPoint(x: c.x - 95, y: c.y + 95))
g.saveGState()
g.setShadow(offset: CGSize(width: -6, height: 6), blur: 14, color: rgb(0x2a1a05, 0.35))
g.addPath(flap)
g.setFillColor(rgb(0xfbf6ea))
g.fillPath()
g.restoreGState()

NSGraphicsContext.current = nil
try! rep.representation(using: .png, properties: [:])!.write(to: outPNG)
