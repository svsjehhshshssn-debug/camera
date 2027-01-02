import AVFoundation
import UIKit

enum AVSetup { static func sound() throws { try AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers]) } } // 手机静音时也能听到语音提示

/// 只在电脑的模拟 iPhone 里用：模拟器没有摄像头，拿一张图当画面，好把整套流程跑一遍
final class Fake {
    static let shared = Fake()
    private var timer: DispatchSourceTimer?, small: Data?, base: UIImage?, big: Data?
    private let slow = DispatchQueue(label: "fake.big"), reel = FileManager.default.temporaryDirectory.appendingPathComponent("reel.mov")
    private let q = DispatchQueue(label: "fake")
    func start() {
        #if targetEnvironment(simulator)
        q.async {
            if self.base == nil, let p = ProcessInfo.processInfo.environment["CP_IMG"], let i = UIImage(contentsOfFile: p) { self.base = Fake.fit(i, 3024, 4032); self.small = Fake.fit(i, 1080, 1440).jpegData(compressionQuality: 0.8); self.slow.async { self.big = Fake.fit(i, 6048, 8064).jpegData(compressionQuality: 0.9); Log.w("fake photo \(self.big?.count ?? 0)"); try? FileManager.default.removeItem(at: self.reel); self.film(self.reel) { Log.w("fake film \($0)") } } }
            Log.w("fake ready"); let t = DispatchSource.makeTimerSource(queue: self.q); t.schedule(deadline: .now(), repeating: 0.05); t.setEventHandler { if let d = self.small { Eye.shared.push(d) } }; t.resume(); self.timer = t
        }
        #endif
    }
    func stop() { q.async { self.timer?.cancel(); self.timer = nil } }
    static func fit(_ i: UIImage, _ w: CGFloat, _ h: CGFloat) -> UIImage { let f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true; return UIGraphicsImageRenderer(size: CGSize(width: w, height: h), format: f).image { _ in let k = max(w / i.size.width, h / i.size.height), s = CGSize(width: i.size.width * k, height: i.size.height * k); i.draw(in: CGRect(x: (w - s.width) / 2, y: (h - s.height) / 2, width: s.width, height: s.height)) } }
    func photo(live: Bool, done: @escaping (Data?, String) -> Void) {
        #if targetEnvironment(simulator)
        slow.async {
            let id = Store.newID(); Log.w("shutter live=\(live)"); try? self.big?.write(to: Store.raw(id)); if live { try? FileManager.default.copyItem(at: self.reel, to: Store.mov(id)) }; done(self.big, id)
        }
        #else
        done(nil, "")
        #endif
    }
    #if targetEnvironment(simulator)
    private func film(_ u: URL, done: @escaping (Bool) -> Void) {
        let W = 1080, H = 1440; guard let w = try? AVAssetWriter(outputURL: u, fileType: .mov), let c = base.map({ Fake.fit($0, CGFloat(W), CGFloat(H)) })?.cgImage else { done(false); return }
        let i = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H]), a = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: i, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
        w.add(i); w.startWriting(); w.startSession(atSourceTime: .zero)
        for k in 0..<45 { while !i.isReadyForMoreMediaData { usleep(5000) }; var p: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, a.pixelBufferPool!, &p); guard let p = p else { continue }; CVPixelBufferLockBaseAddress(p, []); let x = CGContext(data: CVPixelBufferGetBaseAddress(p), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(p), space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!; x.draw(c, in: CGRect(x: k, y: 0, width: W, height: H)); CVPixelBufferUnlockBaseAddress(p, []); a.append(p, withPresentationTime: CMTime(value: CMTimeValue(k), timescale: 30)) }
        i.markAsFinished(); w.finishWriting { done(w.status == .completed) }
    }
    #endif
}
