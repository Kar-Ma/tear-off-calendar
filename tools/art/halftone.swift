// Prints the board artwork: reads the smooth master and writes it as an offset print, with
// halftone dots on warm paper (the look of the approved app icon). Run through halftone.sh.
//
// It is done here, once, rather than in the page: WKWebView taints canvases that draw file://
// images, so the app could not read the artwork's pixels, and this way it costs nothing at
// run time.
import AppKit

let args = CommandLine.arguments
let source = NSBitmapImageRep(data: try! Data(contentsOf: URL(fileURLWithPath: args[1])))!.cgImage!
let w = source.width
let h = source.height
let space = CGColorSpace(name: CGColorSpace.sRGB)!
let info = CGImageAlphaInfo.noneSkipLast.rawValue
var px = [UInt8](repeating: 0, count: w * h * 4)
func context(_ data: UnsafeMutableRawPointer) -> CGContext {
    CGContext(
        data: data, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: space,
        bitmapInfo: info)!
}
px.withUnsafeMutableBytes {
    context($0.baseAddress!).draw(source, in: CGRect(x: 0, y: 0, width: w, height: h))
}

let paper = [248.0, 230.0, 207.0]  // the sheet's paper, warm cream
let pitch = 3.57  // half a dot's period, in master pixels (about 1.55 pt at full size)
let dots = 0.26  // how much of the tone is carried by dots; the rest stays continuous
let screens = [15.0, 75.0, 0.0].map { $0 * .pi / 180 }  // one angle per ink, as on a press
var seed = 7
func random() -> Double {
    seed = (seed * 16807) % 2_147_483_647
    return Double(seed) / 2_147_483_647
}
for y in 0..<h {
    for x in 0..<w {
        let o = (y * w + x) * 4
        for k in 0..<3 {
            let (c, s) = (cos(screens[k]), sin(screens[k]))
            let u = (Double(x) * c + Double(y) * s) / pitch * .pi
            let v = (-Double(x) * s + Double(y) * c) / pitch * .pi
            let threshold = cos(u) * cos(v) * 0.5 + 0.5
            let tone = Double(px[o + k]) / 255
            let dot = min(1, max(0, (tone - threshold) * 2.2 + 0.5))
            let ink = tone * (1 - dots) + dot * dots + (random() - 0.5) * 0.05
            // Ink never quite reaches black, and white is the bare paper.
            px[o + k] = UInt8(max(0, min(255, (0.1 + 0.9 * ink) * paper[k])))
        }
    }
}
let printed = px.withUnsafeMutableBytes { context($0.baseAddress!).makeImage()! }
let jpeg = NSBitmapImageRep(cgImage: printed).representation(
    using: .jpeg, properties: [.compressionFactor: 0.88])!
try! jpeg.write(to: URL(fileURLWithPath: args[2]))
print("Wrote \(args[2]) (\(w) x \(h), \(jpeg.count / 1024) KB)")
