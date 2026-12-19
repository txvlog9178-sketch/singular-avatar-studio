param(
    [Parameter(Mandatory = $true)]
    [string]$SrcPath,
    [string]$OutDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'avatars\singular-starcat\assets'),
    [string]$CheckPath = ''
)

$ErrorActionPreference = 'Stop'

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$code = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class StarcatMatterV2 {
    public static void Process(string srcPath, string outDir, string checkPath) {
        using (var srcOrig = new Bitmap(srcPath)) {
            int w = srcOrig.Width * 2;  // 1198
            int h = srcOrig.Height * 2; // 2048
            var rect = new Rectangle(0, 0, w, h);

            using (var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
                using (var g = Graphics.FromImage(bmp)) {
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.SmoothingMode = SmoothingMode.HighQuality;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    g.DrawImage(srcOrig, 0, 0, w, h);
                }

                var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
                byte[] rawBuf = new byte[w * h * 4];
                Marshal.Copy(data.Scan0, rawBuf, 0, rawBuf.Length);
                bmp.UnlockBits(data);

                // Subtle 3x3 unsharp mask (amount=0.55) to restore crisp anime lineart at 2x
                byte[] buf = new byte[rawBuf.Length];
                Array.Copy(rawBuf, buf, rawBuf.Length);
                double sharpAmt = 0.55;
                for (int y = 1; y < h - 1; y++) {
                    for (int x = 1; x < w - 1; x++) {
                        int p = (y * w + x) * 4;
                        for (int c = 0; c < 3; c++) {
                            double blur = (
                                rawBuf[((y - 1) * w + (x - 1)) * 4 + c] +
                                rawBuf[((y - 1) * w + x) * 4 + c] * 2 +
                                rawBuf[((y - 1) * w + (x + 1)) * 4 + c] +
                                rawBuf[(y * w + (x - 1)) * 4 + c] * 2 +
                                rawBuf[p + c] * 4 +
                                rawBuf[(y * w + (x + 1)) * 4 + c] * 2 +
                                rawBuf[((y + 1) * w + (x - 1)) * 4 + c] +
                                rawBuf[((y + 1) * w + x) * 4 + c] * 2 +
                                rawBuf[((y + 1) * w + (x + 1)) * 4 + c]
                            ) / 16.0;
                            double val = rawBuf[p + c] + sharpAmt * (rawBuf[p + c] - blur);
                            buf[p + c] = (byte)Math.Max(0, Math.Min(255, Math.Round(val)));
                        }
                    }
                }

                bool[] isBg = new bool[w * h];
                var queue = new Queue<int>();

                Action<int, int> trySeed = (x, y) => {
                    if (x < 0 || x >= w || y < 0 || y >= h) return;
                    int idx = y * w + x;
                    if (isBg[idx]) return;
                    int p = idx * 4;
                    byte b = buf[p], gr = buf[p + 1], r = buf[p + 2];
                    int maxC = Math.Max(r, Math.Max(gr, b));
                    int minC = Math.Min(r, Math.Min(gr, b));
                    if (minC >= 232 && (maxC - minC) <= 22) {
                        isBg[idx] = true;
                        queue.Enqueue(idx);
                    }
                };

                for (int x = 0; x < w; x++) { trySeed(x, 0); trySeed(x, h - 1); }
                for (int y = 0; y < h; y++) { trySeed(0, y); trySeed(w - 1, y); }

                // Seed ONLY verified enclosed gaps between outer hair curls & between legs
                // (Never inside cat ears, sleeves, hands, skirt, socks, or floating stars!)
                for (int y = 1240; y <= 1760; y++) {
                    for (int x = 580; x <= 710; x++) {
                        int idx = y * w + x;
                        if (isBg[idx]) continue;
                        int p = idx * 4;
                        if (buf[p] >= 248 && buf[p + 1] >= 248 && buf[p + 2] >= 248) {
                            isBg[idx] = true;
                            queue.Enqueue(idx);
                        }
                    }
                }

                // Small enclosed white pockets strictly in outer purple/pink hair cascades
                for (int y = 660; y <= 1160; y++) {
                    for (int x = 40; x <= 265; x++) {
                        int idx = y * w + x;
                        if (isBg[idx]) continue;
                        int p = idx * 4;
                        if (buf[p] >= 250 && buf[p + 1] >= 250 && buf[p + 2] >= 250) {
                            isBg[idx] = true;
                            queue.Enqueue(idx);
                        }
                    }
                    for (int x = 980; x <= 1160; x++) {
                        if (y < 760) continue; // skip right hand & sleeve
                        int idx = y * w + x;
                        if (isBg[idx]) continue;
                        int p = idx * 4;
                        if (buf[p] >= 250 && buf[p + 1] >= 250 && buf[p + 2] >= 250) {
                            isBg[idx] = true;
                            queue.Enqueue(idx);
                        }
                    }
                }

                int[] dx4 = { 1, -1, 0, 0 };
                int[] dy4 = { 0, 0, 1, -1 };
                while (queue.Count > 0) {
                    int cur = queue.Dequeue();
                    int cx = cur % w, cy = cur / w;
                    for (int k = 0; k < 4; k++) {
                        int nx = cx + dx4[k], ny = cy + dy4[k];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int nidx = ny * w + nx;
                        if (isBg[nidx]) continue;
                        int p = nidx * 4;
                        byte b = buf[p], gr = buf[p + 1], r = buf[p + 2];
                        int maxC = Math.Max(r, Math.Max(gr, b));
                        int minC = Math.Min(r, Math.Min(gr, b));
                        if (minC >= 224 && (maxC - minC) <= 26) {
                            isBg[nidx] = true;
                            queue.Enqueue(nidx);
                        }
                    }
                }

                byte[] matted = new byte[buf.Length];
                Array.Copy(buf, matted, buf.Length);
                for (int y = 0; y < h; y++) {
                    for (int x = 0; x < w; x++) {
                        int idx = y * w + x;
                        int p = idx * 4;
                        if (isBg[idx]) {
                            matted[p] = 0; matted[p + 1] = 0; matted[p + 2] = 0; matted[p + 3] = 0;
                            continue;
                        }
                        bool nearBg = false;
                        for (int dy = -1; dy <= 1 && !nearBg; dy++) {
                            for (int dx = -1; dx <= 1; dx++) {
                                int nx = x + dx, ny = y + dy;
                                if (nx >= 0 && nx < w && ny >= 0 && ny < h && isBg[ny * w + nx]) {
                                    nearBg = true; break;
                                }
                            }
                        }
                        if (nearBg) {
                            double b = buf[p], gr = buf[p + 1], r = buf[p + 2];
                            double lum = (r + gr + b) / 3.0;
                            if (lum > 180.0) {
                                double a = Math.Max(0.08, Math.Min(1.0, (255.0 - lum) / 75.0));
                                matted[p]     = (byte)Math.Max(0.0, Math.Min(255.0, (b  - (1.0 - a) * 255.0) / a));
                                matted[p + 1] = (byte)Math.Max(0.0, Math.Min(255.0, (gr - (1.0 - a) * 255.0) / a));
                                matted[p + 2] = (byte)Math.Max(0.0, Math.Min(255.0, (r  - (1.0 - a) * 255.0) / a));
                                matted[p + 3] = (byte)(a * 255.0);
                            }
                        }
                    }
                }

                Action<byte[], string> savePng = (bytes, filename) => {
                    using (var outBmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
                        var od = outBmp.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                        Marshal.Copy(bytes, 0, od.Scan0, bytes.Length);
                        outBmp.UnlockBits(od);
                        outBmp.Save(System.IO.Path.Combine(outDir, filename), ImageFormat.Png);
                    }
                };

                byte[] starL = new byte[matted.Length];
                byte[] starR = new byte[matted.Length];
                byte[] bodyFull = new byte[matted.Length];
                Array.Copy(matted, bodyFull, matted.Length);

                Action<int, int, byte[]> extractComponent = (seedX, seedY, targetBuf) => {
                    bool[] vis = new bool[w * h];
                    var q = new Queue<int>();
                    int sidx = seedY * w + seedX;
                    if (isBg[sidx]) return;
                    vis[sidx] = true; q.Enqueue(sidx);
                    int[] dx8 = { 1, -1, 0, 0, 1, -1, 1, -1 };
                    int[] dy8 = { 0, 0, 1, -1, 1, 1, -1, -1 };
                    while (q.Count > 0) {
                        int cur = q.Dequeue();
                        int cx = cur % w, cy = cur / w, p = cur * 4;
                        targetBuf[p] = matted[p]; targetBuf[p+1] = matted[p+1]; targetBuf[p+2] = matted[p+2]; targetBuf[p+3] = matted[p+3];
                        bodyFull[p] = 0; bodyFull[p+1] = 0; bodyFull[p+2] = 0; bodyFull[p+3] = 0;
                        for (int k = 0; k < 8; k++) {
                            int nx = cx + dx8[k], ny = cy + dy8[k];
                            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                            int nidx = ny * w + nx;
                            if (vis[nidx] || isBg[nidx]) continue;
                            vis[nidx] = true; q.Enqueue(nidx);
                        }
                    }
                };
                extractComponent(276, 490, starL);
                extractComponent(950, 350, starR);

                // Extract sharp original Irises BEFORE cleaning sclera on bodyFull
                Action<double, double, double, string> saveIris = (cx, cy, radius, filename) => {
                    byte[] iris = new byte[matted.Length];
                    for (int y = (int)(cy - radius - 3); y <= (int)(cy + radius + 3); y++) {
                        for (int x = (int)(cx - radius - 3); x <= (int)(cx + radius + 3); x++) {
                            if (x < 0 || x >= w || y < 0 || y >= h) continue;
                            double d = Math.Sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
                            if (d > radius) continue;
                            double a = d < radius - 4.0 ? 1.0 : Math.Max(0.0, (radius - d) / 4.0);
                            int p = (y * w + x) * 4;
                            iris[p] = buf[p]; iris[p+1] = buf[p+1]; iris[p+2] = buf[p+2];
                            iris[p+3] = (byte)(a * 255.0);
                        }
                    }
                    savePng(iris, filename);
                };
                saveIris(560.0, 382.0, 20.5, "06_iris_l.png");
                saveIris(654.0, 342.0, 22.5, "07_iris_r.png");

                // Cleanly paint spotless anime sclera over original irises on bodyFull
                // while preserving her original dark upper/lower eyelashes!
                Action<double, double, double, double, double> cleanSclera = (cx, cy, rx, ry, angleDeg) => {
                    double rad = angleDeg * Math.PI / 180.0;
                    double cosA = Math.Cos(rad), sinA = Math.Sin(rad);
                    for (int y = (int)(cy - ry - 6); y <= (int)(cy + ry + 6); y++) {
                        for (int x = (int)(cx - rx - 6); x <= (int)(cx + rx + 6); x++) {
                            if (x < 0 || x >= w || y < 0 || y >= h) continue;
                            double ox = x - cx, oy = y - cy;
                            double lx = ox * cosA + oy * sinA;
                            double ly = -ox * sinA + oy * cosA;
                            double d = Math.Sqrt((lx / rx) * (lx / rx) + (ly / ry) * (ly / ry));
                            if (d >= 1.0) continue;
                            int p = (y * w + x) * 4;
                            byte b = bodyFull[p], gr = bodyFull[p + 1], r = bodyFull[p + 2];
                            double lum = 0.299 * r + 0.587 * gr + 0.114 * b;
                            bool isEyelash = (ly < -ry * 0.68 && lum < 88.0) || (lum < 68.0 && Math.Abs(lx) > rx * 0.65);
                            if (isEyelash) continue;

                            double wgt = d <= 0.78 ? 1.0 : Math.Max(0.0, (1.0 - d) / 0.22);
                            wgt = wgt * wgt * (3.0 - 2.0 * wgt);
                            double shadowT = Math.Max(0.0, Math.Min(1.0, (-ly / ry + 0.18) / 0.8));
                            double sr = 253.0 - shadowT * 26.0;
                            double sg = 251.0 - shadowT * 28.0;
                            double sb = 255.0 - shadowT * 18.0;
                            bodyFull[p]     = (byte)Math.Round(b  * (1.0 - wgt) + sb * wgt);
                            bodyFull[p + 1] = (byte)Math.Round(gr * (1.0 - wgt) + sg * wgt);
                            bodyFull[p + 2] = (byte)Math.Round(r  * (1.0 - wgt) + sr * wgt);
                        }
                    }
                };
                cleanSclera(558.0, 385.0, 25.0, 19.0, -15.0);
                cleanSclera(657.0, 345.0, 26.5, 20.5, -15.0);

                savePng(starL, "01_star_l.png");
                savePng(starR, "02_star_r.png");
                savePng(bodyFull, "03_body_full.png");

                if (!string.IsNullOrEmpty(checkPath)) {
                    using (var fullBmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
                        var fd = fullBmp.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                        Marshal.Copy(bodyFull, 0, fd.Scan0, bodyFull.Length);
                        fullBmp.UnlockBits(fd);
                        using (var crop = new Bitmap(300, 260, PixelFormat.Format32bppArgb))
                        using (var cg = Graphics.FromImage(crop)) {
                            cg.Clear(Color.FromArgb(255, 16, 20, 36));
                            cg.DrawImage(fullBmp, new Rectangle(0, 0, 300, 260), new Rectangle(454, 230, 300, 260), GraphicsUnit.Pixel);
                            crop.Save(checkPath, ImageFormat.Png);
                        }
                    }
                }
            }
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
[StarcatMatterV2]::Process($SrcPath, $OutDir, $CheckPath)
Write-Output 'Starcat v2 2x seamless extraction complete.'
