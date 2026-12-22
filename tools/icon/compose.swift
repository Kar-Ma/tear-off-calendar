// Turns the approved marigold artwork into the app icon: the calendar's top sheet takes the
// icon's own rounded shape, with no board around it (owner, 22 Dec 2026: macOS's corners cut
// the artwork's board away, and a smaller calendar on a visible board "still looked off").
//
// The print is only scaled, never redrawn. The artwork's left and bottom edges stay on the
// sheet's edges, so its curl and tear still reach them; paper copied from a blank part of the
// artwork is added at the top and right, so the staples, flower and year have room. Page edges
// show along the bottom. Geometry follows Apple's icon grid: an 824-point body on a 1024
// canvas. Run through make-icon.sh.
import AppKit

let args = CommandLine.arguments
let S = 1024
let space = CGColorSpace(name: CGColorSpace.sRGB)!
let art = NSBitmapImageRep(data: try! Data(contentsOf: URL(fileURLWithPath: args[1])))!.cgImage!
var source = [UInt8](repeating: 0, count: S * S * 4)
source.withUnsafeMutableBytes {
    CGContext(
        data: $0.baseAddress!, width: S, height: S, bitsPerComponent: 8, bytesPerRow: S * 4,
        space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        .draw(art, in: CGRect(x: 0, y: 0, width: S, height: S))
}
func rgb(_ r: Double, _ g: Double, _ b: Double, _ a: Double = 1) -> CGColor {
    CGColor(srgbRed: r / 255, green: g / 255, blue: b / 255, alpha: a)
}

let scale = 0.86  // of the artwork
let stack = 26.0  // height of the page edges showing at the bottom
let pages = 4

// 1. The top sheet, in artwork pixels (y down).
let left = 64  // the artwork's sheet starts here
let bottom = 959  // and ends here; its page edges lie below
let W = Int(824 / scale) + 2
let H = Int((824 - stack) / scale) + 2
let blank = (x: 335, y: 836, w: 145, h: 84)  // bare paper
func mirror(_ v: Int, _ n: Int) -> Int {  // repeat without a seam
    let m = v % (2 * n)
    return m < n ? m : 2 * n - 1 - m
}
func ramp(_ x: Int, _ from: Double, _ to: Double) -> Double {
    let t = min(1, max(0, (Double(x) - from) / (to - from)))
    return t * t * (3 - 2 * t)
}
var pixels = [UInt8](repeating: 255, count: W * H * 4)
for y in 0..<H {
    for x in 0..<W {
        var ax = x + left
        let ay = y - (H - bottom)
        let paper = ((blank.y + mirror(y, blank.h)) * S + blank.x + mirror(x, blank.w)) * 4
        var print = 0.0  // how much of the artwork shows here, rather than added paper
        if (95...100).contains(ay) && ax > 926 {
            // The dotted tear line runs on to the new edge: repeat its last dash (18 px apart).
            ax = 909 + (ax - 909) % 18
            print = 1
        } else if ax < S && ay >= 0 {
            print = (1 - ramp(ax, 930, 952)) * ramp(ay, 60, 74)
        }
        for c in 0..<3 {
            let bare = Double(source[paper + c]) + [0, 2, 3][c]  // evens out a slight colour cast
            let ink = print > 0 ? Double(source[(ay * S + ax) * 4 + c]) : bare
            pixels[(y * W + x) * 4 + c] = UInt8(min(255, ink * print + bare * (1 - print)))
        }
    }
}
let sheet = pixels.withUnsafeMutableBytes {
    CGContext(
        data: $0.baseAddress!, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4,
        space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!.makeImage()!
}

// 2. The icon: a shadow, the page edges, then the sheet, all in the same rounded shape.
let g = CGContext(
    data: nil, width: S, height: S, bitsPerComponent: 8, bytesPerRow: S * 4, space: space,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
let body = CGRect(x: 100, y: 100, width: 824, height: 824)
func shape(raised: Double) -> CGPath {
    CGPath(
        roundedRect: body.offsetBy(dx: 0, dy: raised), cornerWidth: 185, cornerHeight: 185,
        transform: nil)
}
func fill(_ path: CGPath, _ color: CGColor, shadow: (dy: Double, blur: Double, color: CGColor)?) {
    g.saveGState()
    if let s = shadow {
        g.setShadow(offset: CGSize(width: 0, height: s.dy), blur: s.blur, color: s.color)
    }
    g.addPath(path)
    g.setFillColor(color)
    g.fillPath()
    g.restoreGState()
}
fill(shape(raised: 0), rgb(226, 196, 158), shadow: (-10, 24, rgb(0, 0, 0, 0.3)))
g.addPath(shape(raised: 0))
g.clip()
for i in 0..<pages {
    let edge = shape(raised: stack * Double(i) / Double(pages))
    fill(edge, rgb(247, 224, 194), shadow: nil)
    g.addPath(edge)
    g.setStrokeColor(rgb(150, 108, 66, 0.75))
    g.setLineWidth(2.5)
    g.strokePath()
}
fill(shape(raised: stack), rgb(248, 224, 197), shadow: (-3, 6, rgb(60, 30, 0, 0.55)))
g.addPath(shape(raised: stack))
g.clip()
g.interpolationQuality = .high
g.draw(
    sheet,
    in: CGRect(x: 100, y: 99 + stack, width: Double(W) * scale, height: Double(H) * scale))

let out = NSBitmapImageRep(cgImage: g.makeImage()!).representation(using: .png, properties: [:])!
try! out.write(to: URL(fileURLWithPath: args[2]))
print("Wrote \(args[2])")
