import AVFoundation
import CoreImage
import ImageIO
import Photos
import UIKit
import UniformTypeIdentifiers

/// 底片和实况短片：放在 App 自己的文件夹，留最近 80 张
enum Store {
    static let dir: URL = { let u = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("orig", isDirectory: true); try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true); var v = URLResourceValues(); v.isExcludedFromBackup = true; var w = u; try? w.setResourceValues(v); return u }()
    static func ok(_ id: String) -> Bool { !id.isEmpty && id.allSatisfy { $0.isLetter || $0.isNumber || $0 == "-" } }
    static func newID() -> String { String(Int(Date().timeIntervalSince1970 * 1000)) + "-" + String(UUID().uuidString.prefix(6)) }
    static func raw(_ id: String) -> URL { dir.appendingPathComponent(id + ".heic") }
    static func mov(_ id: String) -> URL { dir.appendingPathComponent(id + ".mov") }

    private static let lock = NSLock()
    private static var coming: [String: [(Bool) -> Void]] = [:]
    static func expect(_ id: String) { lock.lock(); coming[id] = coming[id] ?? []; lock.unlock() }
    static func arrived(_ id: String, ok: Bool) { lock.lock(); let w = coming.removeValue(forKey: id); lock.unlock(); w?.forEach { $0(ok) } }
    /// 实况短片比照片晚一两秒才写完
    static func movie(_ id: String, done: @escaping (URL?) -> Void) {
        guard ok(id) else { done(nil); return }
        let back: (Bool) -> Void = { _ in done(FileManager.default.fileExists(atPath: mov(id).path) ? mov(id) : nil) }
        lock.lock(); if coming[id] != nil { coming[id]?.append(back); lock.unlock(); DispatchQueue.global().asyncAfter(deadline: .now() + 8) { arrived(id, ok: false) } } else { lock.unlock(); back(true) }
    }
    static func tidy() {
        let f = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []; let ids = Set(f.map { $0.deletingPathExtension().lastPathComponent }).sorted()
        for id in ids.dropLast(80) { try? FileManager.default.removeItem(at: raw(id)); try? FileManager.default.removeItem(at: mov(id)) }
    }
    /// 4800 万的原图太大，网页那边吃不下，缩到修图要的大小再给它
    static func shrink(_ data: Data, side: Int, id: String, live: Bool) -> Taken? {
        autoreleasepool {
            guard let s = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary), let p = CGImageSourceCopyPropertiesAtIndex(s, 0, nil) as? [CFString: Any], let w = p[kCGImagePropertyPixelWidth] as? Int, let h = p[kCGImagePropertyPixelHeight] as? Int else { return nil }
            let o: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: max(1000, min(side, 4700)), kCGImageSourceShouldCacheImmediately: true]
            guard let im = CGImageSourceCreateThumbnailAtIndex(s, 0, o as CFDictionary), let jpg = jpeg(im, q: 0.95) else { return nil }
            return Taken(data: jpg, id: id, w: w, h: h, live: live)
        }
    }
    static func jpeg(_ im: CGImage, q: Double, props: [CFString: Any] = [:]) -> Data? {
        let d = NSMutableData(); guard let t = CGImageDestinationCreateWithData(d, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        var p = props; p[kCGImageDestinationLossyCompressionQuality] = q; CGImageDestinationAddImage(t, im, p as CFDictionary); return CGImageDestinationFinalize(t) ? d as Data : nil
    }
}

/// 存进手机相册：修好的照片、实况照片、4800 万底片
enum Album {
    static func save(_ m: [String: Any], done back: @escaping ([String: Any]) -> Void) {
        let done: ([String: Any]) -> Void = { r in Album.report(m, r); back(r) }
        guard let b = m["data"] as? String, let out = Data(base64Encoded: b), out.count > 100 else { done(["ok": false, "why": "data"]); return }
        let id = m["id"] as? String ?? "", live = m["live"] as? Bool ?? false, raw = m["raw"] as? Bool ?? false, flip = m["flip"] as? Bool ?? false
        let pt = (m["part"] as? [NSNumber])?.map { $0.doubleValue } ?? [0, 0, 1, 1], part = pt.count == 4 ? CGRect(x: pt[0], y: pt[1], width: pt[2], height: pt[3]) : CGRect(x: 0, y: 0, width: 1, height: 1)
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { s in
            guard s == .authorized || s == .limited else { done(["ok": false, "why": "denied"]); return }
            let old = raw && Store.ok(id) && FileManager.default.fileExists(atPath: Store.raw(id).path) ? Store.raw(id) : nil
            guard live, Store.ok(id) else { plain(out, id, old, done); return }
            Store.movie(id) { u in
                guard let u = u else { plain(out, id, old, done); return }
                LivePair.make(photo: out, like: Store.raw(id), movie: u, part: part, flip: flip) { jpg, mov in
                    guard let jpg = jpg, let mov = mov else { plain(out, id, old, done); return }
                    PHPhotoLibrary.shared().performChanges {
                        let r = PHAssetCreationRequest.forAsset(); let o = PHAssetResourceCreationOptions(); o.shouldMoveFile = true
                        r.addResource(with: .photo, fileURL: jpg, options: o); r.addResource(with: .pairedVideo, fileURL: mov, options: o)
                        if let old = old { PHAssetCreationRequest.forAsset().addResource(with: .photo, fileURL: old, options: nil) }
                    } completionHandler: { ok, e in if ok { done(["ok": true, "live": true, "raw": old != nil]) } else { Log.w("live \(String(describing: e))"); plain(out, id, old, done) } }
                }
            }
        }
    }
    private static func report(_ m: [String: Any], _ r: [String: Any]) {
        #if targetEnvironment(simulator)
        if let p = ProcessInfo.processInfo.environment["CP_OUT"], let b = m["data"] as? String, let d = Data(base64Encoded: b) { try? d.write(to: URL(fileURLWithPath: p).appendingPathComponent((m["name"] as? String ?? "x") )) }
        Log.w("saved \(r)")
        #endif
    }
    private static func plain(_ d: Data, _ id: String, _ old: URL?, _ done: @escaping ([String: Any]) -> Void) {
        PHPhotoLibrary.shared().performChanges {
            PHAssetCreationRequest.forAsset().addResource(with: .photo, data: d, options: nil)
            if let old = old { PHAssetCreationRequest.forAsset().addResource(with: .photo, fileURL: old, options: nil) }
        } completionHandler: { ok, e in if !ok { Log.w("save \(String(describing: e))") }; done(["ok": ok, "live": false, "raw": old != nil]) }
    }
}

/// 把修好的照片和按快门前后那几秒的画面配成一对，相册才认得是实况照片。短片按成片的取景一起裁
enum LivePair {
    static func make(photo: Data, like: URL, movie: URL, part: CGRect, flip: Bool, done: @escaping (URL?, URL?) -> Void) {
        let key = UUID().uuidString, tmp = FileManager.default.temporaryDirectory, jpg = tmp.appendingPathComponent(key + ".jpg"), mov = tmp.appendingPathComponent(key + ".mov")
        guard let s = CGImageSourceCreateWithData(photo as CFData, nil), let t = CGImageDestinationCreateWithURL(jpg as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { done(nil, nil); return }
        var p: [CFString: Any] = [kCGImagePropertyMakerAppleDictionary: ["17": key], kCGImageDestinationLossyCompressionQuality: 0.95]
        if let o = CGImageSourceCreateWithURL(like as CFURL, nil), let q = CGImageSourceCopyPropertiesAtIndex(o, 0, nil) as? [CFString: Any], var e = q[kCGImagePropertyExifDictionary] as? [CFString: Any] { e.removeValue(forKey: kCGImagePropertyExifPixelXDimension); e.removeValue(forKey: kCGImagePropertyExifPixelYDimension); p[kCGImagePropertyExifDictionary] = e }
        CGImageDestinationAddImageFromSource(t, s, 0, p as CFDictionary)
        guard CGImageDestinationFinalize(t) else { done(nil, nil); return }
        write(movie, to: mov, key: key, part: part, flip: flip) { ok in
            #if targetEnvironment(simulator)
            if ok { PHLivePhoto.request(withResourceFileURLs: [jpg, mov], placeholderImage: nil, targetSize: .zero, contentMode: .aspectFit) { p, i in Log.w("pair \(String(describing: p?.size)) \(i)") }; Thread.sleep(forTimeInterval: 3) }
            #endif
            done(ok ? jpg : nil, ok ? mov : nil)
        }
    }
    static func tag(_ name: String, _ v: NSCopying & NSObjectProtocol, _ type: String) -> AVMutableMetadataItem { let i = AVMutableMetadataItem(); i.keySpace = .quickTimeMetadata; i.key = name as NSString; i.value = v; i.dataType = type; return i }

    static func write(_ src: URL, to out: URL, key: String, part: CGRect, flip: Bool, done: @escaping (Bool) -> Void) {
        DispatchQueue.global(qos: .userInitiated).async {
            let a = AVURLAsset(url: src)
            guard let tr = a.tracks(withMediaType: .video).first, let rd = try? AVAssetReader(asset: a), let wr = try? AVAssetWriter(outputURL: out, fileType: .mov) else { done(false); return }
            let box = CGRect(origin: .zero, size: tr.naturalSize).applying(tr.preferredTransform), W = abs(box.width), H = abs(box.height)
            let even: (CGFloat) -> CGFloat = { max(2, ($0 / 2).rounded(.down) * 2) }, cut = CGRect(x: part.minX * W, y: (1 - part.maxY) * H, width: even(part.width * W), height: even(part.height * H))
            let vc = AVMutableVideoComposition(asset: a) { r in
                var im = r.sourceImage; let e = im.extent
                if flip { im = im.transformed(by: CGAffineTransform(translationX: e.minX + e.maxX, y: 0).scaledBy(x: -1, y: 1)) }
                r.finish(with: im.transformed(by: CGAffineTransform(translationX: -cut.minX - e.minX, y: -cut.minY - e.minY)).cropped(to: CGRect(origin: .zero, size: cut.size)), context: nil)
            }
            vc.renderSize = cut.size
            let ro = AVAssetReaderVideoCompositionOutput(videoTracks: [tr], videoSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]); ro.videoComposition = vc
            guard rd.canAdd(ro) else { done(false); return }; rd.add(ro)
            let vi = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: cut.width, AVVideoHeightKey: cut.height]); vi.expectsMediaDataInRealTime = false
            guard wr.canAdd(vi) else { done(false); return }; wr.add(vi)
            wr.metadata = [tag("com.apple.quicktime.content.identifier", key as NSString, "com.apple.metadata.datatype.UTF-8")]
            let spec: [String: Any] = [kCMMetadataFormatDescriptionMetadataSpecificationKey_Identifier as String: "mdta/com.apple.quicktime.still-image-time", kCMMetadataFormatDescriptionMetadataSpecificationKey_DataType as String: "com.apple.metadata.datatype.int8"]
            var fd: CMFormatDescription?; CMMetadataFormatDescriptionCreateWithMetadataSpecifications(allocator: kCFAllocatorDefault, metadataType: kCMMetadataFormatType_Boxed, metadataSpecifications: [spec] as CFArray, formatDescriptionOut: &fd)
            let mi = AVAssetWriterInput(mediaType: .metadata, outputSettings: nil, sourceFormatHint: fd), ad = AVAssetWriterInputMetadataAdaptor(assetWriterInput: mi); if wr.canAdd(mi) { wr.add(mi) }
            guard rd.startReading(), wr.startWriting() else { done(false); return }
            wr.startSession(atSourceTime: .zero)
            let mid = CMTimeMultiplyByFloat64(a.duration, multiplier: 0.5)
            if wr.inputs.contains(mi) { ad.append(AVTimedMetadataGroup(items: [tag("com.apple.quicktime.still-image-time", 0 as NSNumber, "com.apple.metadata.datatype.int8")], timeRange: CMTimeRange(start: mid, duration: CMTime(value: 1, timescale: 200)))); mi.markAsFinished() }
            let q = DispatchQueue(label: "pair"); var over = false
            vi.requestMediaDataWhenReady(on: q) {
                while vi.isReadyForMoreMediaData, !over {
                    if let b = ro.copyNextSampleBuffer(), vi.append(b) { continue }
                    over = true; vi.markAsFinished(); let good = rd.status == .completed
                    if !good { Log.w("read \(rd.status.rawValue) \(String(describing: rd.error)) \(String(describing: wr.error))"); rd.cancelReading(); wr.cancelWriting(); done(false); return }
                    wr.finishWriting { if wr.status != .completed { Log.w("write \(String(describing: wr.error))") }; done(wr.status == .completed) }
                }
            }
        }
    }
}

enum Log {
    private static let t0 = Date()
    static func w(_ x: String) {
        let s = x + String(format: "  @%.1f", Date().timeIntervalSince(t0))
        NSLog("CP %@", s)
        #if targetEnvironment(simulator)
        if let p = ProcessInfo.processInfo.environment["CP_LOG"], let d = (s + "\n").data(using: .utf8) { if let h = FileHandle(forWritingAtPath: p) { h.seekToEndOfFile(); h.write(d); h.closeFile() } else { FileManager.default.createFile(atPath: p, contents: d) } }
        #endif
    }
}
