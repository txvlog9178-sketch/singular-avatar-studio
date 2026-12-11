$ErrorActionPreference = 'Stop'

$refPath = 'C:\Users\rqh24\.gemini\antigravity\brain\f5fdd3e2-0ec2-4dfe-8332-27e4b87d1ac4\scratch\starcat_face_ref.png'
$closedPath = 'C:\Users\rqh24\.gemini\antigravity\brain\f5fdd3e2-0ec2-4dfe-8332-27e4b87d1ac4\face_closed_1796978323047.jpg'
$happyPath = 'C:\Users\rqh24\.gemini\antigravity\brain\f5fdd3e2-0ec2-4dfe-8332-27e4b87d1ac4\face_happy_1796978262467.jpg'
$talkPath = 'C:\Users\rqh24\.gemini\antigravity\brain\f5fdd3e2-0ec2-4dfe-8332-27e4b87d1ac4\starcat_face_open_mouth_1796978383261.jpg'
$bodyPath = 'f:\Live2d\avatars\singular-starcat\assets\03_body_full.png'
$outDir = 'f:\Live2d\avatars\singular-starcat\assets'
$checkPath = 'C:\Users\rqh24\.gemini\antigravity\brain\f5fdd3e2-0ec2-4dfe-8332-27e4b87d1ac4\scratch\face_variants_check.png'

$code = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class PainterlyFaceExtractor {
    static byte[] Load512(string path) {
        using (var src = new Bitmap(path))
        using (var bmp = new Bitmap(512, 512, PixelFormat.Format32bppArgb)) {
            using (var g = Graphics.FromImage(bmp)) {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.DrawImage(src, 0, 0, 512, 512);
            }
            var data = bmp.LockBits(new Rectangle(0, 0, 512, 512), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            byte[] buf = new byte[512 * 512 * 4];
            Marshal.Copy(data.Scan0, buf, 0, buf.Length);
            bmp.UnlockBits(data);
            return buf;
        }
    }

    static Tuple<int, int, double, double, double> AlignAndCalibrate(byte[] refBuf, byte[] varBuf, string label) {
        // Align on unchanged hair/ear/chin ring (excluding eyes x:155..365, y:190..285 and mouth x:235..305, y:275..325)
        int bestDx = 0, bestDy = 0;
        long bestSad = long.MaxValue;

        for (int dy = -24; dy <= 24; dy++) {
            for (int dx = -24; dx <= 24; dx++) {
                long sad = 0;
                int count = 0;
                for (int y = 90; y <= 430; y += 4) {
                    for (int x = 90; x <= 420; x += 4) {
                        bool inEyeOrMouth = (x >= 155 && x <= 365 && y >= 190 && y <= 325);
                        if (inEyeOrMouth) continue;
                        int vx = x - dx, vy = y - dy;
                        if (vx < 0 || vx >= 512 || vy < 0 || vy >= 512) continue;
                        int rp = (y * 512 + x) * 4;
                        int vp = (vy * 512 + vx) * 4;
                        sad += Math.Abs(refBuf[rp] - varBuf[vp]) +
                               Math.Abs(refBuf[rp + 1] - varBuf[vp + 1]) +
                               Math.Abs(refBuf[rp + 2] - varBuf[vp + 2]);
                        count++;
                    }
                }
                if (count > 0 && sad < bestSad) {
                    bestSad = sad;
                    bestDx = dx;
                    bestDy = dy;
                }
            }
        }

        // Measure cheek/chin skin bias over safe skin pixels
        int[][] skinPts = {
            new[] { 205, 298 }, new[] { 225, 305 }, new[] { 255, 265 },
            new[] { 315, 250 }, new[] { 270, 322 }, new[] { 290, 315 }
        };
        double sumDr = 0, sumDg = 0, sumDb = 0;
        int n = 0;
        foreach (var pt in skinPts) {
            int rx = pt[0], ry = pt[1];
            int vx = rx - bestDx, vy = ry - bestDy;
            if (vx < 0 || vx >= 512 || vy < 0 || vy >= 512) continue;
            int rp = (ry * 512 + rx) * 4;
            int vp = (vy * 512 + vx) * 4;
            sumDb += refBuf[rp] - varBuf[vp];
            sumDg += refBuf[rp + 1] - varBuf[vp + 1];
            sumDr += refBuf[rp + 2] - varBuf[vp + 2];
            n++;
        }
        double dr = n > 0 ? sumDr / n : 0;
        double dg = n > 0 ? sumDg / n : 0;
        double db = n > 0 ? sumDb / n : 0;
        Console.WriteLine(string.Format("{0}: bestShift=({1},{2}) skinBias=({3:F1},{4:F1},{5:F1})", label, bestDx, bestDy, dr, dg, db));
        return Tuple.Create(bestDx, bestDy, dr, dg, db);
    }

    static byte[] ExtractPatch1198x2048(
        byte[] varBuf,
        Tuple<int, int, double, double, double> cal,
        double cxFull, double cyFull,
        double rx, double ry,
        double angleDeg,
        double scaleLocalX = 1.0
    ) {
        int fw = 1198, fh = 2048;
        byte[] outBuf = new byte[fw * fh * 4];
        double rad = angleDeg * Math.PI / 180.0;
        double cosA = Math.Cos(rad);
        double sinA = Math.Sin(rad);
        int dx = cal.Item1, dy = cal.Item2;
        double dr = cal.Item3, dg = cal.Item4, db = cal.Item5;

        int minX = Math.Max(0, (int)(cxFull - rx - 10));
        int maxX = Math.Min(fw - 1, (int)(cxFull + rx + 10));
        int minY = Math.Max(0, (int)(cyFull - ry - 10));
        int maxY = Math.Min(fh - 1, (int)(cyFull + ry + 10));

        for (int y = minY; y <= maxY; y++) {
            for (int x = minX; x <= maxX; x++) {
                double ox = x - cxFull;
                double oy = y - cyFull;
                double lx = ox * cosA + oy * sinA;
                double ly = -ox * sinA + oy * cosA;
                double d = Math.Sqrt((lx / rx) * (lx / rx) + (ly / ry) * (ly / ry));
                if (d >= 1.0) continue;

                double alpha = d <= 0.68 ? 1.0 : Math.Max(0.0, (1.0 - d) / 0.32);
                alpha = alpha * alpha * (3.0 - 2.0 * alpha);

                // Map back from 1198x2048 to 512x512 variant crop (origin 348, 120)
                double srcLx = lx / scaleLocalX;
                double srcOx = srcLx * cosA - ly * sinA;
                double srcOy = srcLx * sinA + ly * cosA;
                int sx = (int)Math.Round((cxFull + srcOx) - 348.0 - dx);
                int sy = (int)Math.Round((cyFull + srcOy) - 120.0 - dy);
                if (sx < 0 || sx >= 512 || sy < 0 || sy >= 512) continue;

                int vp = (sy * 512 + sx) * 4;
                int op = (y * fw + x) * 4;
                outBuf[op]     = (byte)Math.Max(0, Math.Min(255, varBuf[vp] + db));
                outBuf[op + 1] = (byte)Math.Max(0, Math.Min(255, varBuf[vp + 1] + dg));
                outBuf[op + 2] = (byte)Math.Max(0, Math.Min(255, varBuf[vp + 2] + dr));
                outBuf[op + 3] = (byte)Math.Round(alpha * 255.0);
            }
        }
        return outBuf;
    }

    static void SavePng(byte[] buf, int w, int h, string path) {
        using (var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
            var d = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
            Marshal.Copy(buf, 0, d.Scan0, buf.Length);
            bmp.UnlockBits(d);
            bmp.Save(path, ImageFormat.Png);
        }
    }

    public static void Run(string refPath, string closedPath, string happyPath, string talkPath, string bodyPath, string outDir, string checkPath) {
        byte[] refBuf = Load512(refPath);
        byte[] closedBuf = Load512(closedPath);
        byte[] happyBuf = Load512(happyPath);
        byte[] talkBuf = Load512(talkPath);

        var calClosed = AlignAndCalibrate(refBuf, closedBuf, "Closed");
        var calHappy  = AlignAndCalibrate(refBuf, happyBuf,  "Happy");
        var calTalk   = AlignAndCalibrate(refBuf, talkBuf,   "Talking");

        var eyeClosedL = ExtractPatch1198x2048(closedBuf, calClosed, 552, 384, 39, 28, -15);
        var eyeClosedR = ExtractPatch1198x2048(closedBuf, calClosed, 658, 344, 41, 30, -15);
        var eyeHappyL  = ExtractPatch1198x2048(happyBuf,  calHappy,  552, 384, 39, 28, -15);
        var eyeHappyR  = ExtractPatch1198x2048(happyBuf,  calHappy,  658, 344, 41, 30, -15);
        var mouthSmile = ExtractPatch1198x2048(happyBuf,  calHappy,  618, 415, 25, 18, -15);
        var mouthOpen  = ExtractPatch1198x2048(talkBuf,   calTalk,   618, 415, 25, 18, -15);
        var mouthSurp  = ExtractPatch1198x2048(talkBuf,   calTalk,   618, 415, 23, 18, -15, 0.72);

        SavePng(eyeClosedL, 1198, 2048, System.IO.Path.Combine(outDir, "10_eye_closed_l.png"));
        SavePng(eyeClosedR, 1198, 2048, System.IO.Path.Combine(outDir, "11_eye_closed_r.png"));
        SavePng(eyeHappyL,  1198, 2048, System.IO.Path.Combine(outDir, "16_eye_happy_l.png"));
        SavePng(eyeHappyR,  1198, 2048, System.IO.Path.Combine(outDir, "17_eye_happy_r.png"));
        SavePng(mouthSmile, 1198, 2048, System.IO.Path.Combine(outDir, "13_mouth_smile.png"));
        SavePng(mouthOpen,  1198, 2048, System.IO.Path.Combine(outDir, "14_mouth_open.png"));
        SavePng(mouthSurp,  1198, 2048, System.IO.Path.Combine(outDir, "15_mouth_surprised.png"));

        // Composite 4-up face preview (Original | Closed | Happy | Talking) on 03_body_full.png
        using (var bodyBmp = new Bitmap(bodyPath))
        using (var grid = new Bitmap(300 * 4, 300, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(grid)) {
            g.Clear(Color.FromArgb(255, 18, 22, 38));
            Action<int, byte[][]> drawPanel = (col, overlays) => {
                using (var panel = new Bitmap(1198, 2048, PixelFormat.Format32bppArgb)) {
                    using (var pg = Graphics.FromImage(panel)) {
                        pg.DrawImage(bodyBmp, 0, 0, 1198, 2048);
                        foreach (var ov in overlays) {
                            using (var ovBmp = new Bitmap(1198, 2048, PixelFormat.Format32bppArgb)) {
                                var od = ovBmp.LockBits(new Rectangle(0, 0, 1198, 2048), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                                Marshal.Copy(ov, 0, od.Scan0, ov.Length);
                                ovBmp.UnlockBits(od);
                                pg.DrawImage(ovBmp, 0, 0, 1198, 2048);
                            }
                        }
                    }
                    g.DrawImage(panel, new Rectangle(col * 300, 0, 300, 300), new Rectangle(454, 210, 300, 300), GraphicsUnit.Pixel);
                }
            };
            drawPanel(0, new byte[0][]);
            drawPanel(1, new[] { eyeClosedL, eyeClosedR });
            drawPanel(2, new[] { eyeHappyL, eyeHappyR, mouthSmile });
            drawPanel(3, new[] { mouthOpen });
            grid.Save(checkPath, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
[PainterlyFaceExtractor]::Run($refPath, $closedPath, $happyPath, $talkPath, $bodyPath, $outDir, $checkPath)
Write-Output 'Painterly face extraction complete.'
