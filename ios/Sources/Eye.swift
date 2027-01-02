import AVFoundation
import CoreImage
import CoreMotion
import UIKit

struct Frame { let n: Int; let data: Data }
struct Taken { let data: Data; let id: String; let w: Int; let h: Int; let live: Bool }

/// 苹果自己的相机：取景画面、真快门（最高 4800 万像素）、实况照片、变焦、补光、对焦、曝光
final class Eye: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    static let shared = Eye()
    let session = AVCaptureSession()
    private let q = DispatchQueue(label: "eye.session"), fq = DispatchQueue(label: "eye.frame", qos: .userInteractive), pq = DispatchQueue(label: "eye.photo", qos: .userInitiated)
    private let shutter = AVCapturePhotoOutput(), video = AVCaptureVideoDataOutput()
    private var input: AVCaptureDeviceInput?
    private var wide: CGFloat = 1            // “1x”对应的变焦倍数：有超广角的手机是 2
    private var wanted = false, liveOn = false
    private let ci = CIContext(options: [.cacheIntermediates: false])
    private let lock = NSLock()
    private var n = 0, side: CGFloat = 1440, last: Frame?, asked = Date.distantPast
    private var waiting: [(Int, (Frame?) -> Void)] = []
    private var shots: [Int64: Shot] = [:]
    private let motion = CMMotionManager()
    var onTilt: ((Double, Double, Double) -> Void)?
    private(set) var face: UIInterfaceOrientation = .portrait
    #if targetEnvironment(simulator)
    static let sim = true
    #else
    static let sim = false
    #endif

    override init() {
        super.init()
        let c = NotificationCenter.default
        c.addObserver(forName: .AVCaptureSessionRuntimeError, object: session, queue: nil) { [weak self] _ in self?.q.async { if let s = self, s.wanted { s.session.startRunning() } } }
        c.addObserver(forName: .AVCaptureSessionInterruptionEnded, object: session, queue: nil) { [weak self] _ in self?.q.async { if let s = self, s.wanted, !s.session.isRunning { s.session.startRunning() } } }
        c.addObserver(forName: .AVCaptureDeviceSubjectAreaDidChange, object: nil, queue: nil) { [weak self] _ in self?.q.async { self?.auto() } }
    }

    // MARK: 打开、关掉
    func open(front: Bool, live: Bool, done: @escaping ([String: Any]) -> Void) {
        wanted = true
        if Eye.sim { Fake.shared.start(); startTilt(); done(["front": front, "min": 0.5, "max": 10, "torch": !front, "mp": 4838]); return }
        AVCaptureDevice.requestAccess(for: .video) { ok in
            guard ok else { done(["err": "denied"]); return }
            self.q.async {
                guard let d = self.pick(front) else { done(["err": "none"]); return }
                do { try self.build(d, live: live) } catch { done(["err": "none"]); return }
                if self.wanted { self.session.startRunning() }
                self.startTilt()
                let mx = min(d.maxAvailableVideoZoomFactor / self.wide, 10)
                done(["front": front, "min": Double(d.minAvailableVideoZoomFactor / self.wide), "max": Double(front ? 1 : mx), "torch": d.hasTorch, "mp": self.megapixels()])
            }
        }
    }
    func close() {
        wanted = false; motion.stopAccelerometerUpdates()
        if Eye.sim { Fake.shared.stop(); return }
        q.async { if !self.wanted { self.session.stopRunning() } }
    }

    private func pick(_ front: Bool) -> AVCaptureDevice? {
        if front { return AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front) ?? AVCaptureDevice.default(.builtInTrueDepthCamera, for: .video, position: .front) }
        let one = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back)
        let all = AVCaptureDevice.DiscoverySession(deviceTypes: [.builtInTripleCamera, .builtInDualWideCamera, .builtInDualCamera], mediaType: .video, position: .back).devices
        guard let multi = all.first else { return one }
        // 有的机型只有单独用主摄才给 4800 万像素，那就用主摄
        if let o = one, most(o) > most(multi) * 1.3 { return o }
        return multi
    }
    private func most(_ d: AVCaptureDevice) -> Double {
        guard #available(iOS 16.0, *) else { return 0 }
        return d.formats.flatMap { $0.supportedMaxPhotoDimensions }.map { Double($0.width) * Double($0.height) }.max() ?? 0
    }

    private func build(_ d: AVCaptureDevice, live: Bool) throws {
        session.beginConfiguration(); defer { session.commitConfiguration() }
        if input?.device.uniqueID != d.uniqueID {
            if let i = input { session.removeInput(i); input = nil }
            session.sessionPreset = .photo
            let i = try AVCaptureDeviceInput(device: d)
            guard session.canAddInput(i) else { throw NSError(domain: "eye", code: 1) }
            session.addInput(i); input = i
        }
        session.automaticallyConfiguresCaptureDeviceForWideColor = false
        if !session.outputs.contains(shutter), session.canAddOutput(shutter) { session.addOutput(shutter) }
        if !session.outputs.contains(video) {
            video.alwaysDiscardsLateVideoFrames = true
            video.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
            video.setSampleBufferDelegate(self, queue: fq)
            if session.canAddOutput(video) { session.addOutput(video) }
        }
        shutter.maxPhotoQualityPrioritization = .quality
        setLive(live)
        if #available(iOS 17.0, *) {
            if shutter.isZeroShutterLagSupported { shutter.isZeroShutterLagEnabled = true }
            if shutter.isResponsiveCaptureSupported { shutter.isResponsiveCaptureEnabled = true }
        }
        wide = 1
        if let f = d.constituentDevices.first, f.deviceType == .builtInUltraWideCamera, let s = d.virtualDeviceSwitchOverVideoZoomFactors.first { wide = CGFloat(truncating: s) }
        orient()
        try? d.lockForConfiguration()
        d.videoZoomFactor = max(d.minAvailableVideoZoomFactor, min(wide, d.maxAvailableVideoZoomFactor))
        d.isSubjectAreaChangeMonitoringEnabled = true
        if d.isLowLightBoostSupported { d.automaticallyEnablesLowLightBoostWhenAvailable = true }
        d.setExposureTargetBias(0, completionHandler: nil)
        d.unlockForConfiguration()
        auto()
    }
    private func setLive(_ on: Bool) {
        let v = on && shutter.isLivePhotoCaptureSupported
        if shutter.isLivePhotoCaptureEnabled != v { shutter.isLivePhotoCaptureEnabled = v }
        liveOn = v
        if #available(iOS 16.0, *), let d = input?.device, let m = d.activeFormat.supportedMaxPhotoDimensions.max(by: { Int($0.width) * Int($0.height) < Int($1.width) * Int($1.height) }) { shutter.maxPhotoDimensions = m }
    }
    func live(_ on: Bool) { guard !Eye.sim else { return }; q.async { guard self.input != nil else { return }; self.session.beginConfiguration(); self.setLive(on); self.session.commitConfiguration() } }
    private func megapixels() -> Int {
        if #available(iOS 16.0, *) { let m = shutter.maxPhotoDimensions; return Int(m.width) * Int(m.height) / 10000 }
        return 1200
    }

    // MARK: 方向
    func turn(_ o: UIInterfaceOrientation) { guard o != .unknown else { return }; face = o; if !Eye.sim { q.async { self.session.beginConfiguration(); self.orient(); self.session.commitConfiguration() } } }
    private func orient() {
        let v: AVCaptureVideoOrientation = face == .landscapeLeft ? .landscapeLeft : face == .landscapeRight ? .landscapeRight : face == .portraitUpsideDown ? .portraitUpsideDown : .portrait
        for c in [video.connection(with: .video), shutter.connection(with: .video)].compactMap({ $0 }) {
            if c.isVideoOrientationSupported { c.videoOrientation = v }
            if c.isVideoMirroringSupported { c.automaticallyAdjustsVideoMirroring = false; c.isVideoMirrored = false }
        }
        if let c = video.connection(with: .video), c.isVideoStabilizationSupported { c.preferredVideoStabilizationMode = .off }
    }

    // MARK: 变焦、补光、对焦、曝光
    private func set(_ f: @escaping (AVCaptureDevice) -> Void) { guard !Eye.sim else { return }; q.async { guard let d = self.input?.device, (try? d.lockForConfiguration()) != nil else { return }; f(d); d.unlockForConfiguration() } }
    func zoom(_ v: Double) { set { d in let z = max(d.minAvailableVideoZoomFactor, min(CGFloat(v) * self.wide, d.maxAvailableVideoZoomFactor)); d.ramp(toVideoZoomFactor: z, withRate: 24) } }
    func torch(_ on: Bool) { set { d in if d.hasTorch, d.isTorchAvailable { if on { try? d.setTorchModeOn(level: 0.6) } else { d.torchMode = .off } } } }
    func bias(_ v: Double) { set { d in d.setExposureTargetBias(max(d.minExposureTargetBias, min(Float(v), d.maxExposureTargetBias)), completionHandler: nil) } }
    private func auto() { set { d in
        let c = CGPoint(x: 0.5, y: 0.5)
        if d.isFocusPointOfInterestSupported { d.focusPointOfInterest = c }
        if d.isFocusModeSupported(.continuousAutoFocus) { d.focusMode = .continuousAutoFocus }
        if d.isExposurePointOfInterestSupported { d.exposurePointOfInterest = c }
        if d.isExposureModeSupported(.continuousAutoExposure) { d.exposureMode = .continuousAutoExposure }
        if d.isWhiteBalanceModeSupported(.continuousAutoWhiteBalance) { d.whiteBalanceMode = .continuousAutoWhiteBalance }
    } }
    func focus(x: Double, y: Double) {
        let p: CGPoint
        switch face { case .landscapeRight: p = CGPoint(x: x, y: y); case .landscapeLeft: p = CGPoint(x: 1 - x, y: 1 - y); default: p = CGPoint(x: y, y: 1 - x) }
        set { d in
            if d.isFocusPointOfInterestSupported, d.isFocusModeSupported(.autoFocus) { d.focusPointOfInterest = p; d.focusMode = .autoFocus }
            if d.isExposurePointOfInterestSupported, d.isExposureModeSupported(.continuousAutoExposure) { d.exposurePointOfInterest = p; d.exposureMode = .continuousAutoExposure }
        }
    }
    private func startTilt() {
        guard motion.isAccelerometerAvailable, !motion.isAccelerometerActive else { return }
        motion.accelerometerUpdateInterval = 0.1
        motion.startAccelerometerUpdates(to: .main) { [weak self] a, _ in if let a = a?.acceleration { self?.onTilt?(a.x * 9.81, a.y * 9.81, a.z * 9.81) } }
    }

    // MARK: 取景画面
    /// 要一张比 after 新的画面；还没有就等下一张
    func frame(after: Int, side s: Int, done: @escaping (Frame?) -> Void) {
        lock.lock(); asked = Date(); side = CGFloat(max(640, min(s, 1920)))
        if let l = last, l.n > after { lock.unlock(); done(l); return }
        let old = waiting; waiting = [(after, done)]; lock.unlock()
        old.forEach { $0.1(nil) }
        DispatchQueue.global().asyncAfter(deadline: .now() + 2) { self.lock.lock(); let late = self.waiting.filter { $0.0 == after }; self.waiting.removeAll { $0.0 == after }; self.lock.unlock(); late.forEach { $0.1(nil) } }
    }
    func push(_ data: Data) {
        lock.lock(); n += 1; let f = Frame(n: n, data: data); last = f; let w = waiting; waiting = []; lock.unlock(); w.forEach { $0.1(f) }
    }
    func captureOutput(_ output: AVCaptureOutput, didOutput s: CMSampleBuffer, from c: AVCaptureConnection) {
        lock.lock(); let idle = Date().timeIntervalSince(asked) > 1 && waiting.isEmpty, side = self.side; lock.unlock()
        guard !idle, let b = CMSampleBufferGetImageBuffer(s) else { return }
        autoreleasepool {
            var im = CIImage(cvPixelBuffer: b); let k = min(1, side / max(im.extent.width, im.extent.height))
            if k < 1 { im = im.transformed(by: CGAffineTransform(scaleX: k, y: k), highQualityDownsample: false) }
            let r = CGRect(x: 0, y: 0, width: im.extent.width.rounded(.down), height: im.extent.height.rounded(.down))
            if let d = ci.jpegRepresentation(of: im.cropped(to: r), colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!, options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.78]) { push(d) }
        }
    }

    // MARK: 按快门
    func photo(max side: Int, live: Bool, quick: Bool, done: @escaping (Taken?) -> Void) {
        if Eye.sim { pq.async { Fake.shared.photo(live: live) { raw, id in done(raw.flatMap { Store.shrink($0, side: side, id: id, live: live) }) } }; return }
        q.async {
            guard self.session.isRunning, self.shutter.connection(with: .video)?.isActive == true else { done(nil); return }
            let s = self.shutter.availablePhotoCodecTypes.contains(.hevc) ? AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.hevc]) : AVCapturePhotoSettings()
            let lv = live && self.liveOn && self.shutter.isLivePhotoCaptureEnabled, id = Store.newID()
            if #available(iOS 16.0, *), let d = self.input?.device {
                let all = d.activeFormat.supportedMaxPhotoDimensions.sorted { Int($0.width) * Int($0.height) < Int($1.width) * Int($1.height) }
                let small = all.last { Int($0.width) * Int($0.height) < 26_000_000 }
                // 动起来抓拍、实况照片：用 1200/2400 万，快；平时用最大
                if let m = (quick || lv) ? small ?? all.first : all.last { let top = self.shutter.maxPhotoDimensions; s.maxPhotoDimensions = Int(m.width) * Int(m.height) <= Int(top.width) * Int(top.height) ? m : top }
            }
            s.photoQualityPrioritization = quick ? .balanced : .quality
            if lv { s.livePhotoMovieFileURL = Store.mov(id); Store.expect(id) }
            let shot = Shot(id: id) { raw in
                self.pq.async { guard let raw = raw else { done(nil); return }; try? raw.write(to: Store.raw(id)); Store.tidy(); done(Store.shrink(raw, side: side, id: id, live: lv)) }
            } end: { [weak self] in self?.q.async { self?.shots[s.uniqueID] = nil } }
            self.shots[s.uniqueID] = shot
            self.shutter.capturePhoto(with: s, delegate: shot)
        }
    }
}

final class Shot: NSObject, AVCapturePhotoCaptureDelegate {
    let id: String; private var got: ((Data?) -> Void)?; private let end: () -> Void
    init(id: String, got: @escaping (Data?) -> Void, end: @escaping () -> Void) { self.id = id; self.got = got; self.end = end }
    func photoOutput(_ o: AVCapturePhotoOutput, didFinishProcessingPhoto p: AVCapturePhoto, error: Error?) { let g = got; got = nil; g?(error == nil ? p.fileDataRepresentation() : nil) }
    func photoOutput(_ o: AVCapturePhotoOutput, didFinishProcessingLivePhotoToMovieFileAt u: URL, duration: CMTime, photoDisplayTime: CMTime, resolvedSettings: AVCaptureResolvedPhotoSettings, error: Error?) { Store.arrived(id, ok: error == nil) }
    func photoOutput(_ o: AVCapturePhotoOutput, didFinishCaptureFor r: AVCaptureResolvedPhotoSettings, error: Error?) { let g = got; got = nil; g?(nil); Store.arrived(id, ok: FileManager.default.fileExists(atPath: Store.mov(id).path)); end() }
}
