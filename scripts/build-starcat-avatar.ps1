$ErrorActionPreference = 'Stop'

$srcPath = 'C:\Users\rqh24\.gemini\antigravity\brain\f5fdd3e2-0ec2-4dfe-8332-27e4b87d1ac4\.user_uploaded\media_1796966465904_269a8498.jpg'
$outDir = 'f:\Live2d\avatars\singular-starcat\assets'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$code = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class StarcatMatter {
    public static void Process(string srcPath, string outDir) {
        using (var srcBmp = new Bitmap(srcPath))
        using (var bmp = new Bitmap(srcBmp.Width, srcBmp.Height, PixelFormat.Format32bppArgb)) {
            using (var g = Graphics.FromImage(bmp)) {
                g.DrawImage(srcBmp, 0, 0, srcBmp.Width, srcBmp.Height);
            }
            int w = bmp.Width;
            int h = bmp.Height;
            var rect = new Rectangle(0, 0, w, h);
            var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            byte[] buf = new byte[w * h * 4];
            Marshal.Copy(data.Scan0, buf, 0, buf.Length);
            bmp.UnlockBits(data);

            // 1. Flood-fill exterior white + enclosed hair/leg gap white
            bool[] isBg = new bool[w * h];
            var queue = new Queue<int>();

            Action<int, int> tryEnqueue = (x, y) => {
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

            for (int x = 0; x < w; x++) { tryEnqueue(x, 0); tryEnqueue(x, h - 1); }
            for (int y = 0; y < h; y++) { tryEnqueue(0, y); tryEnqueue(w - 1, y); }

            // Seed enclosed pure-white gaps (outside white clothing/face boxes)
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    bool protectedZone =
                        (x >= 185 && x <= 440 && y >= 110 && y <= 620) || // face/shirt/skirt/sleeves
                        (x >= 200 && x <= 425 && y >= 720 && y <= 990);   // socks
                    if (protectedZone) continue;
                    int idx = y * w + x;
                    if (isBg[idx]) continue;
                    int p = idx * 4;
                    byte b = buf[p], gr = buf[p + 1], r = buf[p + 2];
                    if (r >= 249 && gr >= 249 && b >= 249) {
                        isBg[idx] = true;
                        queue.Enqueue(idx);
                    }
                }
            }

            // Also seed specific gap between legs (x:290..355, y:620..880) where pure white exists
            for (int y = 620; y <= 880; y++) {
                for (int x = 290; x <= 355; x++) {
                    int idx = y * w + x;
                    if (isBg[idx]) continue;
                    int p = idx * 4;
                    if (buf[p] >= 248 && buf[p + 1] >= 248 && buf[p + 2] >= 248) {
                        isBg[idx] = true;
                        queue.Enqueue(idx);
                    }
                }
            }

            int[] dx4 = { 1, -1, 0, 0 };
            int[] dy4 = { 0, 0, 1, -1 };
            while (queue.Count > 0) {
                int cur = queue.Dequeue();
                int cx = cur % w;
                int cy = cur / w;
                for (int k = 0; k < 4; k++) {
                    int nx = cx + dx4[k];
                    int ny = cy + dy4[k];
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

            // 2. Compute alpha & decontaminate white fringe on 1-2px edge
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

                    // Check if adjacent to background
                    bool nearBg = false;
                    for (int dy = -1; dy <= 1 && !nearBg; dy++) {
                        for (int dx = -1; dx <= 1; dx++) {
                            int nx = x + dx, ny = y + dy;
                            if (nx >= 0 && nx < w && ny >= 0 && ny < h && isBg[ny * w + nx]) {
                                nearBg = true;
                                break;
                            }
                        }
                    }

                    if (nearBg) {
                        double b = buf[p], gr = buf[p + 1], r = buf[p + 2];
                        double lum = (r + gr + b) / 3.0;
                        if (lum > 180.0) {
                            double a = Math.Max(0.08, Math.Min(1.0, (255.0 - lum) / 75.0));
                            double nr = Math.Max(0.0, Math.Min(255.0, (r - (1.0 - a) * 255.0) / a));
                            double ng = Math.Max(0.0, Math.Min(255.0, (gr - (1.0 - a) * 255.0) / a));
                            double nb = Math.Max(0.0, Math.Min(255.0, (b - (1.0 - a) * 255.0) / a));
                            matted[p] = (byte)nb;
                            matted[p + 1] = (byte)ng;
                            matted[p + 2] = (byte)nr;
                            matted[p + 3] = (byte)(a * 255.0);
                        }
                    }
                }
            }

            // Helper to save a buffer to PNG
            Action<byte[], string> savePng = (bytes, path) => {
                using (var outBmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
                    var od = outBmp.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                    Marshal.Copy(bytes, 0, od.Scan0, bytes.Length);
                    outBmp.UnlockBits(od);
                    outBmp.Save(path, ImageFormat.Png);
                }
            };

            // 3. Extract Star L & Star R via connected-component flood fill from their centers
            byte[] starL = new byte[matted.Length];
            byte[] starR = new byte[matted.Length];
            byte[] bodyFull = new byte[matted.Length];
            Array.Copy(matted, bodyFull, matted.Length);

            Action<int, int, byte[]> extractComponent = (seedX, seedY, targetBuf) => {
                bool[] vis = new bool[w * h];
                var q = new Queue<int>();
                int sidx = seedY * w + seedX;
                if (isBg[sidx]) return;
                vis[sidx] = true;
                q.Enqueue(sidx);
                int[] dx8 = { 1, -1, 0, 0, 1, -1, 1, -1 };
                int[] dy8 = { 0, 0, 1, -1, 1, 1, -1, -1 };
                while (q.Count > 0) {
                    int cur = q.Dequeue();
                    int cx = cur % w;
                    int cy = cur / w;
                    int p = cur * 4;
                    targetBuf[p] = matted[p]; targetBuf[p+1] = matted[p+1]; targetBuf[p+2] = matted[p+2]; targetBuf[p+3] = matted[p+3];
                    bodyFull[p] = 0; bodyFull[p+1] = 0; bodyFull[p+2] = 0; bodyFull[p+3] = 0;
                    for (int k = 0; k < 8; k++) {
                        int nx = cx + dx8[k];
                        int ny = cy + dy8[k];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int nidx = ny * w + nx;
                        if (vis[nidx] || isBg[nidx]) continue;
                        vis[nidx] = true;
                        q.Enqueue(nidx);
                    }
                }
            };

            extractComponent(138, 245, starL);
            extractComponent(475, 175, starR);

            savePng(starL, System.IO.Path.Combine(outDir, "01_star_l.png"));
            savePng(starR, System.IO.Path.Combine(outDir, "02_star_r.png"));
            savePng(bodyFull, System.IO.Path.Combine(outDir, "03_body_full.png"));

            // 4. Extract feathered Iris L (280, 191, r=10.5) & Iris R (327, 171, r=11.5)
            Action<double, double, double, string> saveIris = (cx, cy, radius, filename) => {
                byte[] iris = new byte[matted.Length];
                for (int y = (int)(cy - radius - 2); y <= (int)(cy + radius + 2); y++) {
                    for (int x = (int)(cx - radius - 2); x <= (int)(cx + radius + 2); x++) {
                        if (x < 0 || x >= w || y < 0 || y >= h) continue;
                        double d = Math.Sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
                        if (d > radius) continue;
                        double a = d < radius - 2.2 ? 1.0 : Math.Max(0.0, (radius - d) / 2.2);
                        int p = (y * w + x) * 4;
                        iris[p] = buf[p]; iris[p+1] = buf[p+1]; iris[p+2] = buf[p+2];
                        iris[p+3] = (byte)(a * 255.0);
                    }
                }
                savePng(iris, System.IO.Path.Combine(outDir, filename));
            };

            saveIris(280.0, 191.0, 10.5, "06_iris_l.png");
            saveIris(327.0, 171.0, 11.5, "07_iris_r.png");
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
[StarcatMatter]::Process($srcPath, $outDir)
Write-Output 'Starcat matting & extraction complete.'
