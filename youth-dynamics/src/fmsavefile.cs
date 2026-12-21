// Reads and writes Football Manager 27 save files (.fm).
//
// Layout (worked out from FM 27 saves):
//   [0..8]   02 01 "fmf." 08 00 00
//   [9..12]  u32: position of the file index, minus 9
//   [13..25] fixed bytes, kept as they are
//   [26..]   one zstd frame per stored file (game_db.dat, news.dat, ... 1,200+ of them), back to back
//   index:   02 01 "fmf." 08 00 00, then a zstd frame holding the file table. Each file entry ends with
//            [u32 4][".dat" | ".cmt"][u64 offset from byte 26][u64 compressed size][u64 size][16 bytes]
//
// Load() joins every stored file, in offset order, into one buffer (Data), followed by the index - the same
// buffer FM Advisor's reader scans, so its offsets can be used here. Save() writes the buffer back: files that
// were not changed keep their original compressed bytes; changed files are stored as uncompressed zstd frames
// (valid zstd, just larger) and the index offsets are rewritten. FM compresses the save again the next time it saves.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

public class FmSaveEntry { public long Offset, Packed, Size, DataStart; public int IndexPos; }

public class FmSaveFile
{
    public byte[] Raw;                 // the .fm file as read
    public byte[] Data;                // all stored files joined, then the decompressed index
    public byte[] Original;            // copy of Data at load time, to find what changed
    public List<FmSaveEntry> Entries = new List<FmSaveEntry>();
    public int IndexStart;             // position of the index in Raw
    public long IndexDataStart;        // position of the decompressed index in Data
    const int Base = 26;
    static readonly byte[] Magic = { 0x02, 0x01, 0x66, 0x6D, 0x66, 0x2E, 0x08, 0x00, 0x00 };

    public static FmSaveFile Load(string path)
    {
        var s = new FmSaveFile(); s.Raw = File.ReadAllBytes(path);
        for (int k = 0; k < Magic.Length; k++) if (s.Raw[k] != Magic[k]) throw new Exception("not an FM save: " + path);
        s.IndexStart = (int)(BitConverter.ToUInt32(s.Raw, 9) + 9);
        for (int k = 0; k < Magic.Length; k++) if (s.Raw[s.IndexStart + k] != Magic[k]) throw new Exception("save index not found (compressed save expected)");
        byte[] index = ZstdLite.Decompress(s.Raw, s.IndexStart + 9, s.Raw.Length, 0);
        for (int i = 0; i + 32 <= index.Length; i++)
        {
            if (BitConverter.ToInt32(index, i) != 4 || index[i + 4] != (byte)'.') continue;
            string ext = System.Text.Encoding.ASCII.GetString(index, i + 4, 4);
            if (ext != ".dat" && ext != ".cmt") continue;
            s.Entries.Add(new FmSaveEntry { IndexPos = i + 8, Offset = BitConverter.ToInt64(index, i + 8), Packed = BitConverter.ToInt64(index, i + 16), Size = BitConverter.ToInt64(index, i + 24) });
        }
        s.Entries = s.Entries.OrderBy(e => e.Offset).ToList();
        long pos = 0, total = 0;
        foreach (var e in s.Entries) { if (e.Offset != pos) throw new Exception("save layout not recognised (gap at " + pos + ")"); pos += e.Packed; total += e.Size; }
        if (Base + pos != s.IndexStart) throw new Exception("save layout not recognised (index position)");
        s.Data = new byte[total + index.Length];
        long at = 0;
        foreach (var e in s.Entries)
        {
            e.DataStart = at;
            byte[] part = ZstdLite.Decompress(s.Raw, (int)(Base + e.Offset), (int)(Base + e.Offset + e.Packed), e.Size);
            if (part.Length != e.Size) throw new Exception("entry size mismatch at " + e.Offset);
            Buffer.BlockCopy(part, 0, s.Data, (int)at, part.Length); at += part.Length;
        }
        s.IndexDataStart = at; Buffer.BlockCopy(index, 0, s.Data, (int)at, index.Length);
        s.Original = (byte[])s.Data.Clone();
        return s;
    }

    bool Changed(long a, long n)
    {
        for (long i = a; i < a + n; i++) if (Data[i] != Original[i]) return true;
        return false;
    }

    // zstd frame made of raw (stored) blocks: magic, header with 4-byte content size, blocks of up to 128 KB
    public static void WriteRawFrame(Stream o, byte[] d, long a, long n)
    {
        o.Write(new byte[] { 0x28, 0xB5, 0x2F, 0xFD, 0xA0 }, 0, 5);
        o.Write(BitConverter.GetBytes((uint)n), 0, 4);
        long p = 0;
        do
        {
            int len = (int)Math.Min(1 << 17, n - p); bool last = p + len >= n;
            int bh = (len << 3) | (last ? 1 : 0);   // block type 0 = raw
            o.WriteByte((byte)bh); o.WriteByte((byte)(bh >> 8)); o.WriteByte((byte)(bh >> 16));
            o.Write(d, (int)(a + p), len); p += len;
        } while (p < n);
    }

    // Returns the number of stored files that were rewritten.
    public int Save(string path)
    {
        int changed = 0;
        var index = new byte[Data.Length - IndexDataStart]; Buffer.BlockCopy(Data, (int)IndexDataStart, index, 0, index.Length);
        using (var ms = new MemoryStream())
        {
            ms.Write(Raw, 0, Base);
            foreach (var e in Entries)
            {
                long newOff = ms.Position - Base, start = ms.Position;
                if (Changed(e.DataStart, e.Size)) { WriteRawFrame(ms, Data, e.DataStart, e.Size); changed++; }
                else ms.Write(Raw, (int)(Base + e.Offset), (int)e.Packed);
                long packed = ms.Position - start;
                Array.Copy(BitConverter.GetBytes(newOff), 0, index, e.IndexPos, 8);
                Array.Copy(BitConverter.GetBytes(packed), 0, index, e.IndexPos + 8, 8);
            }
            long indexStart = ms.Position;
            ms.Write(Magic, 0, Magic.Length);
            WriteRawFrame(ms, index, 0, index.Length);
            byte[] outb = ms.ToArray();
            Array.Copy(BitConverter.GetBytes((uint)(indexStart - 9)), 0, outb, 9, 4);
            string tmp = path + ".writing";
            File.WriteAllBytes(tmp, outb);
            if (File.Exists(path)) File.Delete(path);
            File.Move(tmp, path);
        }
        return changed;
    }
}
