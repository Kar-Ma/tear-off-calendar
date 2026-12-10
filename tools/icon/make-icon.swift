// Draws the app icon and writes a 1024 px PNG; tools/icon/make-icon.sh makes the .icns.
//
// The whole icon is the calendar (owner, 10 Dec 2026: "the calendar itself needs to fill the
// entirety of the icon"): a dark binding with staples across the top, a fringe of torn stubs,
// and the top sheet caught mid-tear, ripped from the binding on the right with its torn edge
// curling towards you and the next sheet showing underneath. The red "1" is New Year's Day,
// printed like a holiday, in the calendar's own date typeface.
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
var seed: UInt32 = 131
func rnd() -> CGFloat {
    seed = seed &* 1_103_515_245 &+ 12345
    return CGFloat((seed >> 8) & 0xFFFF) / 65535
}
let space = CGColorSpace(name: CGColorSpace.sRGB)!
func gradient(_ colors: [CGColor], _ locations: [CGFloat]) -> CGGradient {
    CGGradient(colorsSpace: space, colors: colors as CFArray, locations: locations)!
}
func text(_ s: String, size: CGFloat, color: CGColor, kern: CGFloat = 0, centreX: CGFloat, baseline y: CGFloat) {
    let str = NSAttributedString(
        string: s,
        attributes: [
            .font: NSFont(name: fontName, size: size) ?? NSFont.boldSystemFont(ofSize: size),
            .foregroundColor: NSColor(cgColor: color)!, .kern: kern,
        ])
    let line = CTLineCreateWithAttributedString(str)
    let b = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
    g.textPosition = CGPoint(x: centreX - b.width / 2 - b.minX, y: y - b.minY)
    CTLineDraw(line, g)
}
func grain(_ rect: CGRect, count: Int, dark: CGColor, light: CGColor) {
    for i in 0..<count {
        g.setFillColor(i % 2 == 0 ? dark : light)
        g.fill(CGRect(x: rect.minX + rnd() * rect.width, y: rect.minY + rnd() * rect.height,
                      width: 1 + CGFloat(i % 3), height: 1.3))
    }
}

let body = CGRect(x: 100, y: 100, width: 824, height: 824)
let bodyPath = CGPath(roundedRect: body, cornerWidth: 185, cornerHeight: 185, transform: nil)
let bindBottom: CGFloat = 770  // binding from here to the top of the body
let paper = rgb(0xf6efdf)
let under = rgb(0xe9dfc8)  // tomorrow's sheet, in the shade of today's

// The drop shadow under the whole object.
g.saveGState()
g.setShadow(offset: CGSize(width: 0, height: -12), blur: 28, color: rgb(0x000000, 0.3))
g.addPath(bodyPath)
g.setFillColor(under)
g.fillPath()
g.restoreGState()

g.saveGState()
g.addPath(bodyPath)
g.clip()

// Tomorrow's sheet fills everything; the stack's edges show along the bottom.
g.setFillColor(under)
g.fill(body)
for i in 0..<6 {
    g.setFillColor(rgb(i % 2 == 0 ? 0xd9ccb0 : 0xeee5d0))
    g.fill(CGRect(x: body.minX, y: body.minY + CGFloat(i) * 6, width: body.width, height: 3))
}
grain(body, count: 2500, dark: rgb(0x5a4220, 0.06), light: rgb(0xffffff, 0.12))

// Today's sheet: attached along the left of the binding, torn away on the right. The tear runs
// from the binding at tearStart down to the right edge at tearEnd, jagged and fibrous.
let tearStart = CGPoint(x: 646, y: bindBottom)
let tearEnd = CGPoint(x: body.maxX + 2, y: 486)
var tear: [CGPoint] = []
let steps = 46
for k in 0...steps {
    let t = CGFloat(k) / CGFloat(steps)
    let p = CGPoint(x: tearStart.x + (tearEnd.x - tearStart.x) * t,
                    y: tearStart.y + (tearEnd.y - tearStart.y) * t)
    // Perpendicular jitter, small at the ends.
    // Fibres: mostly small, uneven bites, now and then a longer one.
    let bite = rnd() < 0.15 ? 9 + rnd() * 6 : 1.5 + rnd() * 5
    let amp = (k == 0 || k == steps) ? 0 : bite * (rnd() < 0.5 ? 1 : -1)
    let dx = tearEnd.y - tearStart.y, dy = -(tearEnd.x - tearStart.x)
    let len = (dx * dx + dy * dy).squareRoot()
    tear.append(CGPoint(x: p.x + dx / len * amp, y: p.y + dy / len * amp))
}
let sheet = CGMutablePath()
sheet.move(to: CGPoint(x: body.minX - 2, y: body.minY + 36))
sheet.addLine(to: CGPoint(x: body.minX - 2, y: bindBottom))
sheet.addLine(to: tearStart)
for p in tear { sheet.addLine(to: p) }
sheet.addLine(to: CGPoint(x: body.maxX + 2, y: body.minY + 36))
sheet.closeSubpath()

// The torn-away part casts a soft shadow onto tomorrow's sheet.
g.saveGState()
g.setShadow(offset: CGSize(width: 4, height: -6), blur: 18, color: rgb(0x3a2812, 0.35))
g.addPath(sheet)
g.setFillColor(paper)
g.fillPath()
g.restoreGState()

g.saveGState()
g.addPath(sheet)
g.clip()
// Paper: a little light from the top left, and grain.
g.drawLinearGradient(
    gradient([rgb(0xfbf6ea), rgb(0xf1e8d4)], [0, 1]),
    start: CGPoint(x: 200, y: 760), end: CGPoint(x: 800, y: 140),
    options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
grain(body, count: 3000, dark: rgb(0x5a4220, 0.07), light: rgb(0xffffff, 0.2))

// The printed sheet: month, a holiday-red "1", a reversed weekday strip.
let ink = rgb(0x1c1712)
let red = rgb(0xc23a22)
text("JANUARY", size: 64, color: ink, kern: 6, centreX: 512, baseline: 668)
text("1", size: 440, color: red, centreX: 512, baseline: 290)
g.setFillColor(ink)
g.fill(CGRect(x: 196, y: 196, width: 632, height: 70))
text("FRIDAY", size: 50, color: paper, kern: 8, centreX: 512, baseline: 213)
g.setFillColor(rgb(0x1c1712, 0.85))
g.fill(CGRect(x: 196, y: 640, width: 632, height: 5))
g.restoreGState()

// The torn edge curls towards you: the back of the paper, lighter, along the tear.
let curl = CGMutablePath()
curl.move(to: tear[0])
for p in tear { curl.addLine(to: p) }
let mid = CGPoint(x: (tearStart.x + tearEnd.x) / 2, y: (tearStart.y + tearEnd.y) / 2)
curl.addQuadCurve(to: tear[0], control: CGPoint(x: mid.x - 84, y: mid.y - 74))
curl.closeSubpath()
g.saveGState()
g.setShadow(offset: CGSize(width: -5, height: -8), blur: 14, color: rgb(0x3a2812, 0.4))
g.addPath(curl)
g.setFillColor(rgb(0xfdfaf2))
g.fillPath()
g.restoreGState()
g.saveGState()
g.addPath(curl)
g.clip()
g.drawLinearGradient(
    gradient([rgb(0xffffff, 0.0), rgb(0xd8ccb2, 0.55)], [0, 1]),
    start: mid, end: CGPoint(x: mid.x - 80, y: mid.y - 70), options: [])
g.restoreGState()

// Binding: dark card with a slight sheen, its shadow on the sheets, and two staples.
let binding = CGRect(x: body.minX, y: bindBottom, width: body.width, height: body.maxY - bindBottom)
g.saveGState()
g.setShadow(offset: CGSize(width: 0, height: -6), blur: 12, color: rgb(0x1a120a, 0.45))
g.setFillColor(rgb(0x2b2119))
g.fill(binding)
g.restoreGState()
g.drawLinearGradient(
    gradient([rgb(0x3d3026), rgb(0x241b14)], [0, 1]),
    start: CGPoint(x: 0, y: body.maxY), end: CGPoint(x: 0, y: bindBottom), options: [])
grain(binding, count: 700, dark: rgb(0x000000, 0.15), light: rgb(0xffffff, 0.05))
// Torn stubs of earlier days, just under the binding, all the way across.
let fringe = CGMutablePath()
var x = body.minX
fringe.move(to: CGPoint(x: x, y: bindBottom))
while x < body.maxX {
    let w = 9 + rnd() * 13
    fringe.addLine(to: CGPoint(x: min(body.maxX, x + w / 2), y: bindBottom - 5 - rnd() * 11))
    x += w
    fringe.addLine(to: CGPoint(x: min(body.maxX, x), y: bindBottom - 1))
}
fringe.addLine(to: CGPoint(x: body.maxX, y: bindBottom))
fringe.closeSubpath()
g.addPath(fringe)
g.setFillColor(rgb(0xece2cc))
g.fillPath()
for sx: CGFloat in [300, 724] {
    let staple = CGRect(x: sx - 44, y: bindBottom + 52, width: 88, height: 18)
    g.setFillColor(rgb(0x14100c, 0.6))
    g.addPath(CGPath(roundedRect: staple.offsetBy(dx: 0, dy: -3), cornerWidth: 9, cornerHeight: 9, transform: nil))
    g.fillPath()
    g.setFillColor(rgb(0xc9ccd1))
    g.addPath(CGPath(roundedRect: staple, cornerWidth: 9, cornerHeight: 9, transform: nil))
    g.fillPath()
    g.setFillColor(rgb(0xffffff, 0.65))
    g.fill(CGRect(x: staple.minX + 10, y: staple.maxY - 6, width: staple.width - 20, height: 3))
}
g.restoreGState()

// A fine edge so the object reads on light and dark Docks alike.
g.addPath(bodyPath)
g.setStrokeColor(rgb(0x3a2812, 0.25))
g.setLineWidth(2)
g.strokePath()

NSGraphicsContext.current = nil
try! rep.representation(using: .png, properties: [:])!.write(to: outPNG)
