// Turns the frames tools/site/capture.mjs saved into an H.264 MP4 and a poster JPEG.
//
//   encode <frames dir> <out.mp4> <poster.jpg> [width height fps bitrate]
//
// frames/index.txt lists "<seconds> <file>" for each frame Chrome sent, which it does only
// when the picture changes. The video has a fixed frame rate: each of its frames is the
// newest captured frame at that moment. About 1.7 MB for the five-second tear.
import AVFoundation
import AppKit

let args = CommandLine.arguments
guard args.count >= 4 else { fatalError("usage: encode <frames dir> <out.mp4> <poster.jpg>") }
let dir = URL(fileURLWithPath: args[1])
let out = URL(fileURLWithPath: args[2])
let poster = URL(fileURLWithPath: args[3])
func number(_ i: Int, _ fallback: Int) -> Int { args.count > i ? Int(args[i]) ?? fallback : fallback }
let width = number(4, 900)
let height = number(5, 1200)
let fps = number(6, 30)
let bitrate = number(7, 2_800_000)

let index = try! String(contentsOf: dir.appendingPathComponent("index.txt"), encoding: .utf8)
let frames: [(time: Double, file: String)] = index.split(separator: "\n").compactMap {
    let p = $0.split(separator: " ")
    guard p.count == 2, let t = Double(p[0]) else { return nil }
    return (t, String(p[1]))
}
guard let first = frames.first, let last = frames.last else { fatalError("no frames") }
// Nothing moves between the first frame and the second: keep 0.7 s of that stillness.
let start = frames.count > 1 ? max(first.time, frames[1].time - 0.7) : first.time
// And rest on the new sheet for a moment before the loop starts again.
let duration = last.time - start + 1.3

try? FileManager.default.removeItem(at: out)
let writer = try! AVAssetWriter(outputURL: out, fileType: .mp4)
let input = AVAssetWriterInput(
    mediaType: .video,
    outputSettings: [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: bitrate,
            AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
            AVVideoMaxKeyFrameIntervalKey: fps * 2,
        ],
    ])
let adaptor = AVAssetWriterInputPixelBufferAdaptor(
    assetWriterInput: input,
    sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
    ])
writer.add(input)
writer.shouldOptimizeForNetworkUse = true  // the index first, so it plays while it loads
writer.startWriting()
writer.startSession(atSourceTime: .zero)

func image(_ file: String) -> CGImage {
    let source = CGImageSourceCreateWithURL(dir.appendingPathComponent(file) as CFURL, nil)!
    return CGImageSourceCreateImageAtIndex(source, 0, nil)!
}
let space = CGColorSpace(name: CGColorSpace.sRGB)!
var at = 0
var shown = -1
var buffer: CVPixelBuffer?
for k in 0...Int(duration * Double(fps)) {
    let t = start + Double(k) / Double(fps)
    while at + 1 < frames.count, frames[at + 1].time <= t { at += 1 }
    if at != shown {
        shown = at
        CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer)
        CVPixelBufferLockBaseAddress(buffer!, [])
        let context = CGContext(
            data: CVPixelBufferGetBaseAddress(buffer!), width: width, height: height,
            bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer!), space: space,
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue
                | CGBitmapInfo.byteOrder32Little.rawValue)!
        context.interpolationQuality = .high
        context.draw(image(frames[at].file), in: CGRect(x: 0, y: 0, width: width, height: height))
        CVPixelBufferUnlockBaseAddress(buffer!, [])
    }
    while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.005) }
    adaptor.append(buffer!, withPresentationTime: CMTime(value: CMTimeValue(k), timescale: CMTimeScale(fps)))
}
input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
guard writer.status == .completed else { fatalError("\(String(describing: writer.error))") }

// The poster is the first frame, at the video's size.
let rep = NSBitmapImageRep(cgImage: image(first.file))
let small = NSImage(size: NSSize(width: width, height: height))
small.lockFocus()
NSGraphicsContext.current?.imageInterpolation = .high
NSImage(cgImage: rep.cgImage!, size: .zero).draw(in: NSRect(x: 0, y: 0, width: width, height: height))
small.unlockFocus()
let jpeg = NSBitmapImageRep(data: small.tiffRepresentation!)!.representation(
    using: .jpeg, properties: [.compressionFactor: 0.82])!
try! jpeg.write(to: poster)
print(String(format: "%.1f s, %d frames captured, %d bytes", duration, frames.count,
    (try? FileManager.default.attributesOfItem(atPath: out.path)[.size] as? Int) ?? 0))
