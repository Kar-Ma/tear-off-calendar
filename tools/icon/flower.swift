// Cuts the marigold's bloom out of the app icon for the back of the board (src/back.js): the
// bloom only, without the year, stem, leaves or staples, and with the icon's cream paper
// removed, so that only the ink prints on the cardboard. The bloom is cut straight across
// where the year begins; on the board it sits on a rule there, like a sun coming up.
//
//   swift tools/icon/flower.swift assets/AppIcon.png assets/flower.png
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

// The bloom, in the icon's pixels (y down).
let X = 178, Y = 138, W = 660, H = 312
func step(_ a: Double, _ b: Double, _ v: Double) -> Double { min(1, max(0, (v - a) / (b - a))) }

let out = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
    bitmapFormat: .alphaNonpremultiplied, bytesPerRow: W * 4, bitsPerPixel: 32)!
let pixels = out.bitmapData!
for y in 0..<H {
    for x in 0..<W {
        let gx = x + X, gy = y + Y
        let i = (gy * S + gx) * 4
        let r = Double(source[i]), g = Double(source[i + 1]), b = Double(source[i + 2])
        let hi = max(r, g, b), lo = min(r, g, b)
        let saturation = hi > 0 ? (hi - lo) / hi : 0
        let light = (0.3 * r + 0.59 * g + 0.11 * b) / 255
        // Ink is either coloured (the petals) or dark (the outlines); the paper is neither.
        var alpha = max(step(0.3, 0.5, saturation), step(0.55, 0.3, light))
        if gy < 160 && (gx < 360 || gx > 600) { alpha = 0 }  // the staples and the perforation
        if gy < 235 && gx < 265 { alpha = 0 }  // the torn corner
        let o = (y * W + x) * 4
        pixels[o] = source[i]
        pixels[o + 1] = source[i + 1]
        pixels[o + 2] = source[i + 2]
        pixels[o + 3] = UInt8(alpha * 255)
    }
}
try! out.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: args[2]))
print("Wrote \(args[2]) (\(W)x\(H))")
