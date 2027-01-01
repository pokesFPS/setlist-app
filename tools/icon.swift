// The icon: a waveform that is a loaded barbell. swift tools/icon.swift public
import AppKit
let heights: [CGFloat] = [0.20, 0.46, 0.72, 0.60, 0.13, 0.20, 0.10, 0.16, 0.10, 0.20, 0.13, 0.60, 0.72, 0.46, 0.20]
func draw(_ n: Int, _ to: String) {
  let c = CGContext(data: nil, width: n, height: n, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!, s = CGFloat(n)
  c.setFillColor(CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: s, height: s))
  let glow = CGGradient(colorsSpace: nil, colors: [CGColor(srgbRed: 0.62, green: 0.13, blue: 0.08, alpha: 0.95), CGColor(srgbRed: 0.2, green: 0.03, blue: 0.02, alpha: 0.6), CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 0)] as CFArray, locations: [0, 0.5, 1])!
  c.drawRadialGradient(glow, startCenter: CGPoint(x: s / 2, y: s / 2), startRadius: 0, endCenter: CGPoint(x: s / 2, y: s / 2), endRadius: s * 0.6, options: [])
  let w = s * 0.034, step = s * 0.054, x0 = s / 2 - step * CGFloat(heights.count - 1) / 2
  for (i, h) in heights.enumerated() {
    let plate = h > 0.4, r = CGRect(x: x0 + step * CGFloat(i) - w / 2, y: s / 2 - h * s / 2, width: w, height: h * s)
    c.setFillColor(plate ? CGColor(srgbRed: 1, green: 0.353, blue: 0.29, alpha: 1) : CGColor(srgbRed: 0.965, green: 0.96, blue: 0.95, alpha: 1)); c.addPath(CGPath(roundedRect: r, cornerWidth: w / 2, cornerHeight: w / 2, transform: nil)); c.fillPath()
  }
  try! NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: to))
}
for n in [180, 512] { draw(n, "\(CommandLine.arguments[1])/icon-\(n).png") }
