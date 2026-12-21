// Minimal Zstandard decoder (RFC 8878), used when Windows' tar.exe can't read zstd (Windows 10, older Windows 11).
// Decodes concatenated frames into memory; stops at the end of the data or at bytes that are not a frame.
// No dictionaries (FM doesn't use them).
using System;
using System.IO;

public static class ZstdLite
{
    // ---------------- output buffer
    static byte[] O; static long N;
    static void Ensure(long extra)
    {
        if (N + extra <= O.Length) return;
        long cap = Math.Max(O.Length * 2L, N + extra + (1 << 20));
        if (cap > 0x7FFFFFC7L) cap = 0x7FFFFFC7L;
        if (N + extra > cap) throw new Exception("zstd: output larger than 2 GB");
        Array.Resize(ref O, (int)cap);
    }

    public static void DecompressFile(string src, int offset, string dst)
    {
        byte[] d = File.ReadAllBytes(src);
        O = new byte[Math.Max(1 << 20, (d.Length - offset) * 4)]; N = 0;
        int p = offset;
        while (p + 4 <= d.Length)
        {
            uint magic = BitConverter.ToUInt32(d, p);
            if (magic == 0xFD2FB528) p = Frame(d, p + 4);
            else if ((magic & 0xFFFFFFF0) == 0x184D2A50) p += 8 + (int)BitConverter.ToUInt32(d, p + 4);
            else break;
        }
        using (var fs = File.Create(dst)) fs.Write(O, 0, (int)N);
        O = null;
    }


    // Decodes the frames in d[start, end) and returns the bytes (used per save entry by FmSaveFile).
    public static byte[] Decompress(byte[] d, int start, int end, long expected)
    {
        O = new byte[Math.Max(1 << 16, expected > 0 ? expected : (end - start) * 4L)]; N = 0;
        int p = start;
        while (p + 4 <= end)
        {
            uint magic = BitConverter.ToUInt32(d, p);
            if (magic == 0xFD2FB528) p = Frame(d, p + 4);
            else if ((magic & 0xFFFFFFF0) == 0x184D2A50) p += 8 + (int)BitConverter.ToUInt32(d, p + 4);
            else break;
        }
        var r = new byte[N]; Buffer.BlockCopy(O, 0, r, 0, (int)N); O = null; return r;
    }

    // ---------------- per-frame state
    static int[] Rep = new int[3];
    static byte[] HufSym; static byte[] HufLen; static int HufMax;
    static Fse LLT, OFT, MLT;
    static byte[] Lit = new byte[1 << 17]; static int LitN;

    static int Frame(byte[] d, int p)
    {
        int fhd = d[p++];
        int fcsFlag = fhd >> 6, single = (fhd >> 5) & 1, check = (fhd >> 2) & 1, dictFlag = fhd & 3;
        if (single == 0) p++;                       // window descriptor
        p += new[] { 0, 1, 2, 4 }[dictFlag];
        int fcsSize = fcsFlag == 0 ? single : new[] { 0, 2, 4, 8 }[fcsFlag];
        if (fcsSize > 0)
        {
            long fcs = 0; for (int i = 0; i < fcsSize; i++) fcs |= (long)d[p + i] << (8 * i);
            if (fcsSize == 2) fcs += 256;
            if (fcs > 0 && fcs < 0x7FFF0000L) Ensure(fcs);
        }
        p += fcsSize;
        Rep[0] = 1; Rep[1] = 4; Rep[2] = 8; HufSym = null; LLT = OFT = MLT = null;
        while (true)
        {
            int bh = d[p] | (d[p + 1] << 8) | (d[p + 2] << 16); p += 3;
            int last = bh & 1, type = (bh >> 1) & 3, size = bh >> 3;
            if (type == 0) { Ensure(size); Buffer.BlockCopy(d, p, O, (int)N, size); N += size; p += size; }
            else if (type == 1) { Ensure(size); byte b = d[p]; for (int i = 0; i < size; i++) O[N++] = b; p += 1; }
            else if (type == 2) { Block(d, p, p + size); p += size; }
            else throw new Exception("zstd: reserved block type");
            if (last == 1) break;
        }
        if (check == 1) p += 4;
        return p;
    }

    // ---------------- backward bit reader
    class BitsBack
    {
        byte[] d; int s, e; public long Avail;
        public BitsBack(byte[] d, int s, int e)
        {
            this.d = d; this.s = s; this.e = e;
            int b = d[e - 1]; if (b == 0) throw new Exception("zstd: bad bitstream end");
            int h = 7; while ((b >> h) == 0) h--;
            Avail = (long)(e - s - 1) * 8 + h;
        }
        public int Peek(int n)
        {
            if (n == 0) return 0;
            long lo = Avail - n; long bi = lo >> 3; int sh = (int)(lo & 7);
            ulong v;
            if (bi >= 0 && s + bi + 8 <= e) v = BitConverter.ToUInt64(d, (int)(s + bi));
            else { v = 0; for (int k = 0; k < 8; k++) { long ix = s + bi + k; if (ix >= s && ix < e) v |= (ulong)d[ix] << (8 * k); } }
            return (int)((v >> sh) & ((1UL << n) - 1));
        }
        public int Read(int n) { int v = Peek(n); Avail -= n; return v; }
    }

    // ---------------- FSE
    class Fse { public byte[] Sym; public byte[] Bits; public int[] Base; public int AL; }

    static Fse BuildFse(short[] norm, int nsym, int al)
    {
        int size = 1 << al; var t = new Fse { Sym = new byte[size], Bits = new byte[size], Base = new int[size], AL = al };
        int high = size - 1; var next = new int[nsym];
        for (int s = 0; s < nsym; s++) { if (norm[s] == -1) { t.Sym[high--] = (byte)s; next[s] = 1; } else next[s] = norm[s]; }
        int step = (size >> 1) + (size >> 3) + 3, mask = size - 1, pos = 0;
        for (int s = 0; s < nsym; s++)
            for (int i = 0; i < norm[s]; i++) { t.Sym[pos] = (byte)s; do pos = (pos + step) & mask; while (pos > high); }
        for (int u = 0; u < size; u++)
        {
            int s = t.Sym[u]; int nx = next[s]++; int hb = 31; while ((nx >> hb) == 0) hb--;
            int nb = al - hb; t.Bits[u] = (byte)nb; t.Base[u] = (nx << nb) - size;
        }
        return t;
    }

    static Fse RleFse(int sym) { return new Fse { Sym = new[] { (byte)sym }, Bits = new byte[1], Base = new int[1], AL = 0 }; }

    // reads an FSE table description (forward bits); returns bytes used
    static int ReadFse(byte[] d, int p, int maxSym, int maxAL, out Fse t)
    {
        long bit = 0;
        Func<int, int> peek = n => { long v = 0; for (int k = 0; k < 4; k++) { long ix = p + (bit >> 3) + k; if (ix < d.Length) v |= (long)d[ix] << (8 * k); } return (int)((v >> (int)(bit & 7)) & ((1L << n) - 1)); };
        int al = peek(4) + 5; bit += 4;
        if (al > maxAL) throw new Exception("zstd: accuracy log too large");
        var norm = new short[256]; int remaining = (1 << al) + 1, threshold = 1 << al, nbBits = al + 1, sym = 0;
        while (remaining > 1 && sym <= maxSym)
        {
            int max = (2 * threshold - 1) - remaining; int cnt;
            int v = peek(nbBits);
            if ((v & (threshold - 1)) < max) { cnt = v & (threshold - 1); bit += nbBits - 1; }
            else { cnt = v & (2 * threshold - 1); if (cnt >= threshold) cnt -= max; bit += nbBits; }
            cnt--;
            remaining -= cnt < 0 ? -cnt : cnt;
            norm[sym++] = (short)cnt;
            if (cnt == 0)
            {
                int rep; do { rep = peek(2); bit += 2; sym += rep; } while (rep == 3);
            }
            while (remaining < threshold && threshold > 1) { nbBits--; threshold >>= 1; }
        }
        t = BuildFse(norm, sym, al);
        return (int)((bit + 7) >> 3);
    }

    // ---------------- Huffman
    static int ReadHuffman(byte[] d, int p)
    {
        int hb = d[p]; var w = new byte[256]; int nw;
        int used;
        if (hb < 128)
        {
            Fse t; int fl = ReadFse(d, p + 1, 255, 6, out t);
            var br = new BitsBack(d, p + 1 + fl, p + 1 + hb);
            int s1 = br.Read(t.AL), s2 = br.Read(t.AL); nw = 0;
            while (true)
            {
                w[nw++] = t.Sym[s1]; s1 = t.Base[s1] + br.Read(t.Bits[s1]);
                if (br.Avail < 0) { w[nw++] = t.Sym[s2]; break; }
                w[nw++] = t.Sym[s2]; s2 = t.Base[s2] + br.Read(t.Bits[s2]);
                if (br.Avail < 0) { w[nw++] = t.Sym[s1]; break; }
                if (nw >= 254) throw new Exception("zstd: too many Huffman weights");
            }
            used = 1 + hb;
        }
        else
        {
            nw = hb - 127;
            for (int i = 0; i < nw; i++) { int b = d[p + 1 + i / 2]; w[i] = (byte)((i & 1) == 0 ? b >> 4 : b & 15); }
            used = 1 + (nw + 1) / 2;
        }
        long sum = 0; for (int i = 0; i < nw; i++) if (w[i] > 0) sum += 1L << (w[i] - 1);
        int maxBits = 0; while ((1L << maxBits) <= sum) maxBits++;
        long left = (1L << maxBits) - sum; int lw = 0; while ((1L << lw) < left) lw++;
        w[nw++] = (byte)(lw + 1);
        int size = 1 << maxBits; HufSym = new byte[size]; HufLen = new byte[size]; HufMax = maxBits;
        int pos = 0;
        for (int wt = 1; wt <= maxBits; wt++)
            for (int s = 0; s < nw; s++)
                if (w[s] == wt) { int len = 1 << (wt - 1); byte nb = (byte)(maxBits + 1 - wt); for (int k = 0; k < len; k++) { HufSym[pos] = (byte)s; HufLen[pos] = nb; pos++; } }
        return used;
    }

    static void HufStream(byte[] d, int s, int e, int outPos, int count)
    {
        var br = new BitsBack(d, s, e);
        for (int i = 0; i < count; i++) { int v = br.Peek(HufMax); Lit[outPos + i] = HufSym[v]; br.Avail -= HufLen[v]; }
    }

    // ---------------- sequences tables
    static readonly short[] LLDef = { 4, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 1, 1, 1, 1, 1, -1, -1, -1, -1 };
    static readonly short[] MLDef = { 1, 4, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1 };
    static readonly short[] OFDef = { 1, 1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1 };
    static readonly int[] LLBase = { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 40, 48, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536 };
    static readonly int[] LLBits = { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16 };
    static readonly int[] MLBase = { 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 37, 39, 41, 43, 47, 51, 59, 67, 83, 99, 131, 259, 515, 1027, 2051, 4099, 8195, 16387, 32771, 65539 };
    static readonly int[] MLBits = { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16 };
    static Fse LLPre, MLPre, OFPre;

    static int Table(byte[] d, int p, int mode, ref Fse cur, Fse pre, int maxSym, int maxAL)
    {
        if (mode == 0) { cur = pre; return 0; }
        if (mode == 1) { cur = RleFse(d[p]); return 1; }
        if (mode == 2) { Fse t; int n = ReadFse(d, p, maxSym, maxAL, out t); cur = t; return n; }
        if (cur == null) throw new Exception("zstd: repeat table without a previous one");
        return 0;
    }

    // ---------------- compressed block
    static void Block(byte[] d, int p, int end)
    {
        if (LLPre == null) { LLPre = BuildFse(LLDef, 36, 6); MLPre = BuildFse(MLDef, 53, 6); OFPre = BuildFse(OFDef, 29, 5); }
        // literals
        int b0 = d[p], lt = b0 & 3, sf = (b0 >> 2) & 3;
        if (lt <= 1)
        {
            int size, hs;
            if (sf == 0 || sf == 2) { size = b0 >> 3; hs = 1; }
            else if (sf == 1) { size = (b0 >> 4) + (d[p + 1] << 4); hs = 2; }
            else { size = (b0 >> 4) + (d[p + 1] << 4) + (d[p + 2] << 12); hs = 3; }
            p += hs;
            if (lt == 0) { Buffer.BlockCopy(d, p, Lit, 0, size); p += size; }
            else { byte b = d[p]; for (int i = 0; i < size; i++) Lit[i] = b; p += 1; }
            LitN = size;
        }
        else
        {
            int regen, comp, hs, streams = sf == 0 ? 1 : 4;
            if (sf <= 1) { regen = (b0 >> 4) + ((d[p + 1] & 0x3F) << 4); comp = (d[p + 1] >> 6) + (d[p + 2] << 2); hs = 3; }
            else if (sf == 2) { regen = (b0 >> 4) + (d[p + 1] << 4) + ((d[p + 2] & 3) << 12); comp = (d[p + 2] >> 2) + (d[p + 3] << 6); hs = 4; }
            else { regen = (b0 >> 4) + (d[p + 1] << 4) + ((d[p + 2] & 0x3F) << 12); comp = (d[p + 2] >> 6) + (d[p + 3] << 2) + (d[p + 4] << 10); hs = 5; }
            p += hs; int cend = p + comp;
            if (lt == 2) p += ReadHuffman(d, p);
            else if (HufSym == null) throw new Exception("zstd: treeless literals without a table");
            if (streams == 1) HufStream(d, p, cend, 0, regen);
            else
            {
                int s1 = d[p] | (d[p + 1] << 8), s2 = d[p + 2] | (d[p + 3] << 8), s3 = d[p + 4] | (d[p + 5] << 8);
                int q = p + 6, seg = (regen + 3) / 4;
                HufStream(d, q, q + s1, 0, seg); q += s1;
                HufStream(d, q, q + s2, seg, seg); q += s2;
                HufStream(d, q, q + s3, 2 * seg, seg); q += s3;
                HufStream(d, q, cend, 3 * seg, regen - 3 * seg);
            }
            p = cend; LitN = regen;
        }
        // sequences
        int nseq = d[p++];
        if (nseq >= 128) { if (nseq < 255) { nseq = ((nseq - 128) << 8) + d[p++]; } else { nseq = d[p] + (d[p + 1] << 8) + 0x7F00; p += 2; } }
        int lp = 0;
        if (nseq > 0)
        {
            int modes = d[p++];
            p += Table(d, p, modes >> 6, ref LLT, LLPre, 35, 9);
            p += Table(d, p, (modes >> 4) & 3, ref OFT, OFPre, 31, 8);
            p += Table(d, p, (modes >> 2) & 3, ref MLT, MLPre, 52, 9);
            var br = new BitsBack(d, p, end);
            int sl = br.Read(LLT.AL), so = br.Read(OFT.AL), sm = br.Read(MLT.AL);
            for (int i = 0; i < nseq; i++)
            {
                int ofc = OFT.Sym[so], llc = LLT.Sym[sl], mlc = MLT.Sym[sm];
                int ofv = (1 << ofc) + br.Read(ofc);
                int ml = MLBase[mlc] + br.Read(MLBits[mlc]);
                int ll = LLBase[llc] + br.Read(LLBits[llc]);
                if (i < nseq - 1)
                {
                    sl = LLT.Base[sl] + br.Read(LLT.Bits[sl]);
                    sm = MLT.Base[sm] + br.Read(MLT.Bits[sm]);
                    so = OFT.Base[so] + br.Read(OFT.Bits[so]);
                }
                int off;
                if (ofv > 3) { off = ofv - 3; Rep[2] = Rep[1]; Rep[1] = Rep[0]; Rep[0] = off; }
                else
                {
                    int k = ll == 0 ? ofv + 1 : ofv;
                    if (k == 1) off = Rep[0];
                    else if (k == 2) { off = Rep[1]; Rep[1] = Rep[0]; Rep[0] = off; }
                    else if (k == 3) { off = Rep[2]; Rep[2] = Rep[1]; Rep[1] = Rep[0]; Rep[0] = off; }
                    else { off = Rep[0] - 1; Rep[2] = Rep[1]; Rep[1] = Rep[0]; Rep[0] = off; }
                }
                Ensure(ll + ml);
                Buffer.BlockCopy(Lit, lp, O, (int)N, ll); N += ll; lp += ll;
                long from = N - off; if (from < 0 || off <= 0) throw new Exception("zstd: bad match offset");
                if (off >= ml) { Buffer.BlockCopy(O, (int)from, O, (int)N, ml); N += ml; }
                else { for (int k = 0; k < ml; k++) O[N++] = O[from + k]; }
            }
        }
        int rest = LitN - lp; Ensure(rest); Buffer.BlockCopy(Lit, lp, O, (int)N, rest); N += rest;
    }
}
