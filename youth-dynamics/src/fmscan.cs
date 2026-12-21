using System; using System.IO; using System.Text; using System.Collections.Generic; using System.Linq;

public class FmPlayer {
    public int BlockOffset, PersonOffset; public string First, Last, Common;
    public int BirthDay, BirthYear, CA, PA, Height;
    public byte[] Pos = new byte[15]; public byte[] Attr = new byte[54];
    public string Name { get { if (!string.IsNullOrEmpty(Common)) return Common; return ((First ?? "?") + " " + (Last ?? "?")).Trim(); } }
}

public static class FmScan {
    public static byte[] D;
    public static Dictionary<uint, string> Names = new Dictionary<uint, string>();
    public static int NameCollisions;
    public static List<Dictionary<uint, string>> Runs = new List<Dictionary<uint, string>>();
    public static List<int> RunStart = new List<int>();
    public static string Describe(uint id) {
        var sb = new StringBuilder();
        for (int r = 0; r < Runs.Count; r++) { string s; if (Runs[r].TryGetValue(id, out s)) sb.Append("run" + r + "@" + RunStart[r] + "(" + Runs[r].Count + ")=" + s + "; "); }
        return sb.ToString();
    }
    // contract candidates: club u32 at x, expiry date at x-47
    public static List<int> Contracts(int club) {
        var l = new List<int>();
        for (int x = 47; x < D.Length - 4; x++) {
            if (D[x] != (byte)club || BitConverter.ToInt32(D, x) != club) continue;
            int day = BitConverter.ToUInt16(D, x - 47), yr = BitConverter.ToUInt16(D, x - 45);
            if (day >= 1 && day <= 366 && yr >= 2030 && yr <= 2060) l.Add(x);
        }
        return l;
    }
    // For each candidate value: which players (index) have it as u32 inside [block-before, person+after]
    public static Dictionary<uint, List<int>> ValueOwners(List<FmPlayer> ps, HashSet<uint> cands, int before, int after) {
        var res = new Dictionary<uint, List<int>>(); foreach (var c in cands) res[c] = new List<int>();
        for (int k = 0; k < ps.Count; k++) {
            var p = ps[k]; if (p.PersonOffset == 0) continue;
            int a = Math.Max(0, p.BlockOffset - before), b = Math.Min(D.Length - 4, p.PersonOffset + after);
            var seen = new HashSet<uint>();
            for (int i = a; i < b; i++) { uint v = BitConverter.ToUInt32(D, i); if (cands.Contains(v) && seen.Add(v)) res[v].Add(k); }
        }
        return res;
    }
    public static HashSet<uint> ValuesIn(int a, int b, uint min) {
        var s = new HashSet<uint>(); for (int i = a; i < b; i++) { uint v = BitConverter.ToUInt32(D, i); if (v >= min && v != 0xFFFFFFFF && (v & 0xFFFF0000) != 0xFFFF0000) s.Add(v); } return s;
    }
    // person id candidate: u32 at person-21 -> person offset
    public static Dictionary<uint, int> PersonIds(List<int> persons) {
        var d = new Dictionary<uint, int>();
        foreach (var j in persons) { if (j < 21) continue; uint id = BitConverter.ToUInt32(D, j - 21); if (id > 0 && id < 0x1000000 && !d.ContainsKey(id)) d[id] = j; }
        return d;
    }
    // occurrences of id, each with list of other known person ids found within +-win bytes (u32 aligned to any offset)
    public static List<string> Neighbours(uint id, Dictionary<uint, int> ids, int win, int maxOcc) {
        var res = new List<string>(); var pat = BitConverter.GetBytes(id);
        for (int i = 0; i + 4 <= D.Length && res.Count < maxOcc; i++) {
            if (D[i] != pat[0] || BitConverter.ToUInt32(D, i) != id) continue;
            var names = new List<string>();
            for (int k = Math.Max(0, i - win); k < Math.Min(D.Length - 4, i + win); k++) {
                if (k == i) continue; uint v = BitConverter.ToUInt32(D, k); int p;
                if (v > 255 && ids.TryGetValue(v, out p)) names.Add((k - i) + ":" + PersonName(p));
            }
            res.Add(i + " -> " + names.Count + " ids: " + string.Join(" | ", names.GetRange(0, Math.Min(names.Count, 12))));
        }
        return res;
    }
    // last occurrence of 4-byte pattern within [a,b)
    public static int LastPattern(byte[] pat, int a, int b) {
        for (int i = Math.Min(b, D.Length - pat.Length) - 1; i >= Math.Max(0, a); i--) {
            int j = 0; while (j < pat.Length && D[i + j] == pat[j]) j++; if (j == pat.Length) return i;
        }
        return -1;
    }
    static HashSet<uint> WindowValues(int a, int b) {
        var s = new HashSet<uint>(); a = Math.Max(0, a); b = Math.Min(D.Length - 4, b);
        for (int i = a; i < b; i++) s.Add(BitConverter.ToUInt32(D, i)); return s;
    }
    // windows: [block-pre, person+post] where block = last attribute block before person
    public static List<string> Discriminate(List<int> squadPersons, List<int> allBlocks, List<int> allPersons, int pre, int post, double minIn) {
        Func<int, int> blockFor = (p) => { int lo = 0, hi = allBlocks.Count - 1, r = -1; while (lo <= hi) { int m = (lo + hi) / 2; if (allBlocks[m] < p) { r = allBlocks[m]; lo = m + 1; } else hi = m - 1; } return r; };
        var count = new Dictionary<uint, int>();
        foreach (var p in squadPersons) { int b = blockFor(p); if (b < 0 || p - b > 20000) b = p - 2000; foreach (var v in WindowValues(b - pre, p + post)) { int c; count.TryGetValue(v, out c); count[v] = c + 1; } }
        int need = (int)Math.Ceiling(squadPersons.Count * minIn);
        var cand = new HashSet<uint>(count.Where(kv => kv.Value >= need).Select(kv => kv.Key));
        // background: every person that has a block within 20000 before it
        var bg = new Dictionary<uint, int>(); foreach (var c in cand) bg[c] = 0; int nbg = 0;
        foreach (var p in allPersons) { int b = blockFor(p); if (b < 0 || p - b > 20000) continue; nbg++;
            foreach (var v in WindowValues(b - pre, p + post)) if (cand.Contains(v)) bg[v]++; }
        return cand.Select(v => new { v, i = count[v], o = bg[v] }).OrderBy(x => x.o).Take(40)
            .Select(x => string.Format("0x{0:X8} ({0,10})  in squad {1}/{2}   in all players {3}/{4}", x.v, x.i, squadPersons.Count, x.o, nbg)).ToList();
    }
    // club field: [u32 club] 00 00 00 00 [u32] 01 00 00 FF FF FF FF, searched backwards from the person record
    // [u32 club] 00 00 00 00 [u32] [job byte: 1 = player, other = staff job] 00 00 FF FF FF FF
    // (newer saves can have another value in the byte after the job, e.g. "01 0B 00")
    static int ClubField(int person) {
        int k1 = ClubField(person, false);              // first the usual layout (for players also with the extra byte)
        return k1 >= 0 || !StaffClubs ? k1 : ClubField(person, true);  // staff with the extra byte; only when nothing else matches
    }
    public static bool StaffClubs;   // set by the staff scan (for players the loose layout only gives false matches)
    static int ClubField(int person, bool loose) {
        for (int k = person - 30; k >= Math.Max(4, person - 400); k--) {
            if (D[k] != 0 || D[k + 1] != 0 || D[k + 2] != 0 || D[k + 3] != 0) continue;
            if (D[k + 8] == 0 || (D[k + 9] != 0 && D[k + 8] != 1 && !loose) || D[k + 10] != 0) continue;
            if (D[k + 11] != 0xFF || D[k + 12] != 0xFF || D[k + 13] != 0xFF || D[k + 14] != 0xFF) continue;
            int club = BitConverter.ToInt32(D, k - 4);
            if (club < 0 || club > 500000) continue;
            return k;
        }
        return -1;
    }
    // player id: the u32 right before the club in the club field (team squad lists refer to players by it)
    public static long PlayerId(int person) { int k = ClubField(person); return k < 8 ? -1L : (long)BitConverter.ToUInt32(D, k - 8); }
    // Fallback for players whose club field has another layout (on loan to the club: "... 01 00 00 01 00 6C 07";
    // amateurs: job byte followed by a non-zero flag). Same shape: [id][club][00 00 00 00][wage][01 ?? 00][FFFFFFFF | 01 00 6C 07]
    public static long PlayerIdLoose(int person) {
        for (int k = person - 30; k >= Math.Max(12, person - 400); k--) {
            if (D[k] != 0 || D[k + 1] != 0 || D[k + 2] != 0 || D[k + 3] != 0) continue;
            if (D[k + 8] != 1 || D[k + 10] != 0) continue;
            bool ff = D[k + 11] == 0xFF && D[k + 12] == 0xFF && D[k + 13] == 0xFF && D[k + 14] == 0xFF;
            bool loan = D[k + 11] == 1 && D[k + 12] == 0 && D[k + 13] == 0x6C && D[k + 14] == 7;
            if (!ff && !loan) continue;
            int club = BitConverter.ToInt32(D, k - 4); if (club < 0 || club > 500000) continue;
            long id = BitConverter.ToUInt32(D, k - 8); if (id < 1 || id > 2000000) continue;
            return id;
        }
        return -1;
    }
    // Team squad lists: [u16 n][n x u32 player id]. A club's first team and its second team ("<club> 2", followed by its
    // name record ~30 bytes later) are stored this way; the U19 squad is not. Returns lists where at least 60% of the ids
    // belong to one club: "clubId|offset|nextName|id,id,..."
    public static List<string> TeamLists(Dictionary<uint, int> clubOfId) {
        var res = new List<string>(); var utf8 = new UTF8Encoding(false, false);
        for (int i = 0; i + 14 < D.Length; i++) {
            int n = BitConverter.ToUInt16(D, i); if (n < 11 || n > 70 || i + 2 + 4 * n > D.Length) continue;
            var cnt = new Dictionary<int, int>(); bool bad = false;
            for (int k = 0; k < n; k++) {
                uint v = BitConverter.ToUInt32(D, i + 2 + 4 * k); if (v == 0 || v > 2000000) { bad = true; break; }
                int c; if (clubOfId.TryGetValue(v, out c) && c >= 0) { int x; cnt.TryGetValue(c, out x); cnt[c] = x + 1; }
            }
            if (bad || cnt.Count == 0) continue;
            int best = -1, bc = 0; foreach (var kv in cnt) if (kv.Value > bc) { bc = kv.Value; best = kv.Key; }
            if (bc < n * 0.6) continue;
            string nm = ""; int end = i + 2 + 4 * n;
            for (int j = end; j < end + 80 && j + 8 < D.Length; j++) {
                int L = BitConverter.ToInt32(D, j); if (L < 3 || L > 40 || j + 4 + L > D.Length) continue;
                bool ok = true; for (int t = 0; t < L; t++) if (D[j + 4 + t] < 32) { ok = false; break; }
                if (ok) { try { nm = utf8.GetString(D, j + 4, L); } catch { } break; }
            }
            var ids = new List<string>(); for (int k = 0; k < n; k++) ids.Add(BitConverter.ToUInt32(D, i + 2 + 4 * k).ToString());
            res.Add(best + "|" + i + "|" + nm.Replace("|", "/") + "|" + string.Join(",", ids));
            i = end - 1;
        }
        return res;
    }
    public static int ClubOf(int person) { int k = ClubField(person); return k < 0 ? -1 : BitConverter.ToInt32(D, k - 4); }
    public static int JobOf(int person) { int k = ClubField(person); return k < 0 ? -1 : D[k + 8]; }
    // team names from team records: 03 02 [id u32] 02 ... [len u32][long name][len u32][short name], 80-170 bytes after the id
    static string NameAt(int n, UTF8Encoding utf8, out int next) {
        next = -1; if (n < 0 || n + 4 > D.Length) return null;
        int len = BitConverter.ToInt32(D, n); if (len < 2 || len > 60 || n + 4 + len > D.Length) return null;
        string s; try { s = utf8.GetString(D, n + 4, len); } catch { return null; }
        int letters = 0; foreach (char c in s) { if (char.IsControl(c)) return null; if (char.IsLetter(c)) letters++; }
        if (letters < 2 || !char.IsLetterOrDigit(s[0])) return null;
        next = n + 4 + len; return s;
    }
    // Club table. Every club has a record
    //   [A u32][key u32][key u32] 00 [4 x u32: nation id or -1] [u32] [6 flag bytes] [len][long name][len][short name] ...
    // A is the club's index (0, 1, 2, ... in record order, ~21,000 clubs in two blocks). Further in, the record holds
    // the list "00 FF 00 [n] [n x u32]" whose first entry is the club's own id (the id player contracts point to);
    // the other entries are the ids of its other teams (reserve / youth sides), which some players' contracts point to.
    // Verified against the 132 clubs whose id and index both appear in fixture records (all agree), and the ids are
    // unique and strictly increasing with A. Ids are not simply A + constant: national teams are numbered in between.
    // Records without the list (mostly reserve teams such as "Viking FK 2") get their id from their neighbours,
    // but only where the ids on both sides leave no room for anything else (exact, never guessed).
    public class ClubInfo { public int Id, Index, Offset; public string Long, Short; public bool Direct, Women; public int[] Teams = new int[0]; public int Nation = -1; }
    static int OwnClubId(int a, int b, out bool women, out int[] teams) {
        women = false; teams = new int[0];
        for (int j = a; j + 8 < b; j++) {
            if (D[j] != 0 || D[j + 1] != 0xFF || D[j + 2] > 1) continue;    // 00 FF 00 (men's clubs) / 00 FF 01 (women's clubs)
            int n = D[j + 3]; if (n < 1 || n > 12 || j + 4 + 4 * n > b) continue;
            if (BitConverter.ToInt32(D, j - 4) != -1 && D[j - 1] != 0) continue;
            bool ok = true; for (int k = 0; k < n; k++) { int v = BitConverter.ToInt32(D, j + 4 + 4 * k); if (v < 0 || v > 3000000) { ok = false; break; } }
            if (ok) { women = D[j + 2] == 1; teams = new int[n - 1]; for (int k = 1; k < n; k++) teams[k - 1] = BitConverter.ToInt32(D, j + 4 + 4 * k); return BitConverter.ToInt32(D, j + 4); }
        }
        return -1;
    }
    public static List<ClubInfo> ClubTable() {
        var utf8 = new UTF8Encoding(false, true);
        var recs = new List<ClubInfo>(); var nameEnd = new List<int>();
        for (int p = 37; p + 12 < D.Length; p++) {
            if (D[p - 25] != 0) continue;
            int key = BitConverter.ToInt32(D, p - 33); if (key == 0 || key != BitConverter.ToInt32(D, p - 29)) continue;
            int a = BitConverter.ToInt32(D, p - 37); if (a < 0 || a > 200000) continue;
            // nation fields: -1 or a nation id (two different ones for clubs playing in another country's league, e.g. Cardiff)
            bool ok = true;
            for (int k = 0; k < 4; k++) { int x = BitConverter.ToInt32(D, p - 24 + 4 * k); if (x != -1 && (x < 0 || x > 5000)) { ok = false; break; } }
            if (!ok) continue;
            int nx, nx2; string lg = NameAt(p + 2, utf8, out nx); if (lg == null) continue;
            string sh = NameAt(nx, utf8, out nx2); if (sh == null) continue;
            int nat = -1; for (int k = 0; k < 4 && nat < 0; k++) { int x = BitConverter.ToInt32(D, p - 24 + 4 * k); if (x >= 0) nat = x; }   // first nation field (a few cross-border clubs have two)
            recs.Add(new ClubInfo { Index = a, Offset = p - 37, Long = lg, Short = sh, Id = -1, Nation = nat }); nameEnd.Add(nx2);
        }
        for (int i = 0; i < recs.Count; i++) {
            int end = i + 1 < recs.Count ? recs[i + 1].Offset : D.Length - 8; end = Math.Min(end, nameEnd[i] + 200000);
            bool w; int[] tm; recs[i].Id = OwnClubId(nameEnd[i], end, out w, out tm); recs[i].Direct = recs[i].Id >= 0; recs[i].Women = w; recs[i].Teams = tm;
        }
        // one record per index (the first, unless only a later one has an id)
        var byIdx = new SortedDictionary<int, ClubInfo>();
        foreach (var r in recs) { ClubInfo o; if (!byIdx.TryGetValue(r.Index, out o) || (o.Id < 0 && r.Id >= 0)) byIdx[r.Index] = r; }
        // ids must increase with the index: drop any that don't
        var list = byIdx.Values.ToList(); int last = -1;
        foreach (var r in list) { if (r.Id < 0) continue; if (r.Id <= last) { r.Id = -1; r.Direct = false; r.Teams = new int[0]; } else last = r.Id; }
        // exact gap filling
        int prev = -1;
        for (int i = 0; i < list.Count; i++) {
            if (list[i].Id < 0) continue;
            if (prev >= 0 && i - prev > 1 && list[i].Id - list[prev].Id == list[i].Index - list[prev].Index)
                for (int k = prev + 1; k < i; k++) list[k].Id = list[prev].Id + (list[k].Index - list[prev].Index);
            prev = i;
        }
        return list.Where(r => r.Id >= 0).ToList();
    }
    // club reputation (0-10000): club record "[date] 00 [club u32] 01 00 6C 07 [date] 00 FF FF FF FF ...", reputation u16 at id+49.
    // Found by rank-correlating fields with the clubs' player reputations (rho 0.95); e.g. Liverpool 9798, Viking 6157.
    public static Dictionary<int, int> ClubReps() {
        var res = new Dictionary<int, int>();
        for (int i = 8; i + 64 < D.Length; i++) {
            if (D[i + 4] != 1 || D[i + 5] != 0 || D[i + 6] != 0x6C || D[i + 7] != 7) continue;
            if (D[i - 1] != 0 || D[i - 2] != 7 || D[i + 11] != 7 || D[i + 12] != 0) continue;
            if (D[i + 13] != 0xFF || D[i + 14] != 0xFF || D[i + 15] != 0xFF || D[i + 16] != 0xFF) continue;
            int id = BitConverter.ToInt32(D, i); if (id <= 0 || id > 500000) continue;
            int rep = BitConverter.ToUInt16(D, i + 49); if (rep < 1 || rep > 10000) continue;
            if (!res.ContainsKey(id)) res[id] = rep;
        }
        return res;
    }
    // Club finance records (only clubs in playable leagues have them): [u32 len][long name][u32 len][short name]
    // 01 [6 bytes] [flag] [n] [n x u32] 01 [i32 transfer budget] [i32] [i32] 00 [u32] [u32 wage bill p/w] [u32 wage budget p/w]
    // The id list has a different length per club, so the budget is found after it (a fixed offset only worked for Viking).
    // Checked: Viking 168,207,537; Arsenal 152,700,000 / wage budget 4.46M p/w; Torquay 0 / wage bill 17,980 p/w, which
    // is exactly the sum of its players' wages. The budget can be negative (overspent). Name-pair records elsewhere
    // don't have the 01 / 00 markers and are skipped.
    // Returns key "long|short" -> { transferBudget, wageBudget, wageBill }.
    public static Dictionary<string, long[]> ClubBudgets(HashSet<string> pairs) {
        var res = new Dictionary<string, long[]>();
        var enc = new UTF8Encoding(false, false);
        for (int i = 0; i + 8 < D.Length && res.Count < pairs.Count; i++) {
            int L = D[i]; if (L < 3 || L > 60 || D[i + 1] != 0 || D[i + 2] != 0 || D[i + 3] != 0) continue;
            int j = i + 4 + L; if (j + 4 >= D.Length) continue;
            int L2 = D[j]; if (L2 < 2 || L2 > 40 || D[j + 1] != 0 || D[j + 2] != 0 || D[j + 3] != 0) continue;
            int e = j + 4 + L2; if (e + 600 >= D.Length || D[e] != 1) continue;
            string key = enc.GetString(D, i + 4, L) + "|" + enc.GetString(D, j + 4, L2);
            if (!pairs.Contains(key) || res.ContainsKey(key)) continue;
            int cnt = D[e + 8]; int q = e + 9 + 4 * cnt;
            if (cnt > 40 || q + 30 >= D.Length || D[q] != 1 || D[q + 13] != 0) continue;
            long tb = BitConverter.ToInt32(D, q + 1);
            long bill = BitConverter.ToUInt32(D, q + 18), wb = BitConverter.ToUInt32(D, q + 22);
            if (tb > 2000000000L || tb < -500000000L || bill > 50000000L || wb > 50000000L) continue;
            res[key] = new long[] { tb, wb, bill };
        }
        return res;
    }
    // player market value (GBP) 69 bytes after the attribute block. Matches the game's value column exactly for
    // several checked players (Gruda 82.5M, Haiduc 103.4M, Diaz 103.3M, Vallejo 85.8M); it is the stored value and
    // can lag the value the UI recalculates. 300,000,000 is a placeholder and treated as unknown.
    // Tactics: each record = [u32 len][name][12 x 00][04 02 mentality ...] ... then 11 slots. Slot = in-possession block,
    // out-of-possession block, 1 index byte. Block = 44 00 02 [u16 position bit][side 00/10/20][00][00 01 01][n][00 00 00]
    // [n x 24-byte entries][u32 0][u64 selected role: one role bit + a category bit 21-23].
    static int TacBlock(int i, out int pos, out int side, out int role) {
        pos = -1; side = 0; role = -1;
        if (i + 14 > D.Length || D[i] != 0x44 || D[i+1] != 0 || D[i+2] != 2 || D[i+6] != 0 || D[i+7] != 0 || D[i+8] != 1 || D[i+9] != 1) return -1;
        int pb = BitConverter.ToUInt16(D, i + 3); if (pb == 0 || (pb & (pb - 1)) != 0) return -1;
        pos = 0; while ((pb >> pos) != 1) pos++;
        side = D[i + 5]; if (side != 0 && side != 0x10 && side != 0x20) return -1;
        int n = D[i + 10]; int t = i + 14 + 24 * n; if (n > 40 || t + 12 > D.Length) return -1;
        ulong u = BitConverter.ToUInt64(D, t + 4);
        for (int b = 0; b < 64; b++) if (b < 21 || b > 23) { if (((u >> b) & 1) != 0) { role = b; break; } }
        return t + 12;
    }
    // Players your club has scouted (or knows fully: your squad, much of your league). The game keeps a knowledge
    // history per player: 04 [u32 date] [u32 player id] [u32 date] [u32 0..2] 05 [u16] 01 lo hi 01 lo hi ...
    // Players without any such entry show attribute ranges in the game ("Scouting Required").
    // League fixtures: [home club u32] FF 00 00 [away club u32] FF 00 [u16: day of year in the low 9 bits] [year u16],
    // preceded by xx 4x 00 and a u16 at home-19 that is NOT a reliable match type (league games show 594, 561, 617...). Checked: Torquay's 46
    // National League South rounds and Viking's 30 Eliteserien rounds). Each club's league = the clubs it meets in them.
    // Returns "type|home|away|yyyy-MM-dd".
    public static List<string> Fixtures() {
        var res = new List<string>(); var seen = new HashSet<long>();
        for (int i = 32; i + 20 < D.Length; i++) {
            if (D[i + 4] != 0xFF || D[i + 5] != 0 || D[i + 6] != 0 || D[i + 11] != 0xFF || D[i + 12] != 0) continue;
            if (D[i - 1] != 0 || (D[i - 2] & 0x40) == 0) continue;     // 02 40 00 mostly; 02 41 / 02 44 / 02 C0 / 82 40 also occur
            int h = BitConverter.ToInt32(D, i), a = BitConverter.ToInt32(D, i + 7); if (h <= 0 || a <= 0 || h > 400000 || a > 400000 || h == a) continue;
            int dv = BitConverter.ToUInt16(D, i + 13), y = BitConverter.ToUInt16(D, i + 15); int d = dv & 0x1FF; if (d < 1 || d > 366 || y < 2000 || y > 2100) continue;
            long key = ((long)h << 40) ^ ((long)a << 16) ^ (y * 400 + d); if (!seen.Add(key)) continue;
            res.Add(BitConverter.ToUInt16(D, i - 19) + "|" + h + "|" + a + "|" + new DateTime(y, 1, 1).AddDays(d - 1).ToString("yyyy-MM-dd"));
        }
        return res;
    }
    // Today's in-game date (estimate): the save is full of dates up to today (history) and has far fewer after it
    // (only scheduled events). Picks the day where the median count of the 14 days before it is highest relative to the
    // 14 days after, then steps back to the last busy day. Viking save: 17 Feb 2034 (next fixture was 18 Feb).
    public static string GuessToday(int y0, int y1) {
        var cnt = new Dictionary<int, int>();
        for (int i = 0; i + 4 < D.Length; i++) {
            int d = D[i] | (D[i + 1] << 8); if (d < 1 || d > 366) continue; int y = D[i + 2] | (D[i + 3] << 8); if (y < y0 || y > y1) continue;
            int k = y * 1000 + d; int c; cnt.TryGetValue(k, out c); cnt[k] = c + 1;
        }
        Func<DateTime, int> at = dt => { int c; cnt.TryGetValue(dt.Year * 1000 + dt.DayOfYear, out c); return c; };
        DateTime best = DateTime.MinValue; double bs = 0, bpm = 0;
        for (var d = new DateTime(y0, 1, 15); d <= new DateTime(y1, 12, 15); d = d.AddDays(1)) {
            var past = new List<int>(); var fut = new List<int>();
            for (int k = 0; k < 14; k++) { past.Add(at(d.AddDays(-k))); fut.Add(at(d.AddDays(k + 1))); }
            past.Sort(); fut.Sort(); double pm = past[7], fm = fut[7]; if (pm < 100) continue;
            double s = pm / (fm + 20); if (s > bs) { bs = s; best = d; bpm = pm; }
        }
        if (best == DateTime.MinValue) return "";
        for (int k = 0; k < 7 && at(best) < bpm / 4; k++) best = best.AddDays(-1);
        return best.ToString("yyyy-MM-dd");
    }    public static Dictionary<uint, int> KnownPlayers() {
        var m = new Dictionary<uint, int>();
        for (int i = 0; i < D.Length - 30; i++) {
            if (D[i] != 4 || D[i + 3] != 0 || D[i + 4] != 0 || D[i + 7] != 0 || D[i + 8] != 0 || D[i + 11] != 0 || D[i + 12] != 0) continue;
            if (D[i + 13] > 2 || D[i + 14] != 0 || D[i + 15] != 0 || D[i + 16] != 0 || D[i + 17] != 5 || D[i + 20] != 1 || D[i + 23] != 1) continue;
            if (D[i + 21] > D[i + 22] || D[i + 21] < 1 || D[i + 22] > 20) continue;
            uint pid = BitConverter.ToUInt32(D, i + 5); int n; m.TryGetValue(pid, out n); m[pid] = n + 1;
        }
        return m;
    }
    public static List<string> Tactics() {
        var r = new List<string>();
        for (int i = 300; i < D.Length - 400; i++) {
            if (D[i] != 0x44 || D[i+1] != 0 || D[i+2] != 2 || D[i+3] != 1 || D[i+4] != 0 || D[i+5] != 0) continue;
            string name = null; int ment = -1;
            for (int j = i - 12; j > i - 400; j--) {
                int L = BitConverter.ToInt32(D, j); if (L < 1 || L > 60) continue; int e = j + 4 + L; if (e + 14 > i) continue;
                bool ok = true; for (int k = j + 4; k < e; k++) if (D[k] < 0x20) { ok = false; break; } if (!ok) continue;
                bool z = true; for (int k = e; k < e + 12; k++) if (D[k] != 0) { z = false; break; }
                if (z && D[e+12] == 4 && D[e+13] == 2) { name = Encoding.UTF8.GetString(D, j + 4, L); ment = D[e+14]; break; }
            }
            if (name == null) continue;
            // the byte after each slot = which slot's out-of-possession block belongs to this slot's player
            // (0,1,2... for symmetric shapes; shuffled in asymmetric / custom ones)
            int at = i; var ip = new List<int[]>(); var oop = new List<int[]>(); var link = new List<int>();
            for (int s = 0; s < 11; s++) {
                int p1, s1, r1, p2, s2, r2;
                int e1 = TacBlock(at, out p1, out s1, out r1); if (e1 < 0) break;
                int e2 = TacBlock(e1, out p2, out s2, out r2); if (e2 < 0) break;
                ip.Add(new[] { p1, s1, r1 }); oop.Add(new[] { p2, s2, r2 }); link.Add(D[e2]);
                at = e2 + 1;
            }
            if (ip.Count == 11) {
                bool perm = true; var seen = new bool[11]; foreach (int k in link) { if (k > 10 || seen[k]) { perm = false; break; } seen[k] = true; }
                for (int s = 0; s < 11; s++) {
                    var o = oop[perm ? link[s] : s];
                    r.Add(i + "|" + name.Replace("|", "/") + "|" + ment + "|" + s + "|" + ip[s][0] + "|" + ip[s][1] + "|" + ip[s][2] + "|" + o[0] + "|" + o[1] + "|" + o[2]);
                }
                i = at;
            }
        }
        return r;
    }
    public static long PlayerValue(int block) {
        if (block + 73 > D.Length) return -1;
        long v = BitConverter.ToUInt32(D, block + 69);
        if (v == 0 || v >= 300000000L) return -1;
        return v;
    }
    // player reputation block 30 bytes before the attribute block: [home u16][current u16][world u16][CA u16][PA i16]
    // this CA/PA is the one the game UI shows (the byte at block-15 is a different, older value)
    public static int[] PlayerRep(int block) {
        int r = block - 30; if (r < 0) return null;
        int home = BitConverter.ToUInt16(D, r), cur = BitConverter.ToUInt16(D, r + 2), world = BitConverter.ToUInt16(D, r + 4);
        int ca = BitConverter.ToUInt16(D, r + 6), pa = BitConverter.ToInt16(D, r + 8);
        if (ca < 1 || ca > 200 || pa < -200 || pa > 200 || cur > 10000 || home > 10000 || world > 10000) return null;
        return new[] { home, cur, world, ca, pa };
    }
    // staff blocks: [CA u32][PA u32] 04 05 0C [26 bytes], first copy only (skip repeats at +54)
    public static List<int> StaffBlocks() {
        var l = new List<int>(); int last = -1000;
        for (int i = 0; i + 40 < D.Length; i++) {
            if (i + 120 > D.Length) break;
            if (D[i + 1] != 0 || D[i + 2] != 0 || D[i + 3] != 0) continue;
            int ca = BitConverter.ToInt32(D, i), pa = BitConverter.ToInt32(D, i + 4);
            if (ca < 1 || ca > 200 || pa < -10 || pa > 200) continue;
            bool ok = true; for (int k = 8; k <= 36; k++) if (D[i + k] > 100) { ok = false; break; }
            if (!ok) continue;
            for (int k = 0; k < 46; k++) if (D[i + k] != D[i + 54 + k]) { ok = false; break; }   // history copy follows
            if (!ok) continue;
            int nz = 0; for (int k = 8; k <= 36; k++) if (D[i + k] > 0) nz++;
            if (nz < 20) continue;
            if (i - last == 54) { last = i; continue; }   // repeated history copy
            l.Add(i); last = i;
        }
        return l;
    }
    public static double[,] Corr(List<int> blocks, int from, int to) {
        int n = to - from + 1; var c = new double[n, n];
        for (int a = 0; a < n; a++) for (int b = 0; b < n; b++) {
            double sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0; int m = blocks.Count;
            foreach (var o in blocks) { double x = D[o + from + a], y = D[o + from + b]; sa += x; sb += y; saa += x * x; sbb += y * y; sab += x * y; }
            double cov = sab / m - sa / m * sb / m, va = saa / m - sa * sa / m / m, vb = sbb / m - sb * sb / m / m;
            c[a, b] = (va > 0 && vb > 0) ? cov / Math.Sqrt(va * vb) : 0;
        }
        return c;
    }
    // staff attribute layout (offset from CA): name, position, scale (5 = stored x5, 1 = plain 1-20)
    public static readonly string[] StaffAttrNames = { "Attacking","Defending","Fitness","Goalkeeping","Possession","SetPieces","Tactical","Technical","WorkingWithYoungsters","Adaptability","Authority","Determination","Motivating","PeopleManagement","JudgingPlayerAbility","JudgingPlayerPotential","JudgingStaffAbility","Negotiating","TacticalKnowledge","AnalysingData","Physiotherapy","SportsScience" };
    static readonly int[] StaffPos =   { 12,13,14, 9,15,18,17,16,10,20,24,21,25,11,22,23,28,30,19,27,26,29 };
    static readonly int[] StaffScale = {  5, 5, 5, 5, 5, 5, 5, 5, 1, 1, 1, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5 };
    static bool IsStaffBlock(int i) {
        if (i < 0 || i + 40 > D.Length) return false;
        int ca = BitConverter.ToInt32(D, i), pa = BitConverter.ToInt32(D, i + 4);
        if (ca < 1 || ca > 200 || pa < -10 || pa > 200) return false;
        for (int k = 0; k < StaffPos.Length; k++) { int v = D[i + StaffPos[k]]; if (v > (StaffScale[k] == 1 ? 20 : 100)) return false; }
        return true;
    }
    // staff block sits ~315 bytes before the person record
    public static int StaffBlockFor(int person) {
        foreach (int d in new[] { 315, 324 }) if (IsStaffBlock(person - d)) return person - d;
        for (int d = 250; d <= 420; d++) if (IsStaffBlock(person - d)) return person - d;
        return -1;
    }
    public static int[] StaffValues(int blk) {
        var r = new int[StaffPos.Length];
        for (int k = 0; k < r.Length; k++) { int v = D[blk + StaffPos[k]]; r[k] = StaffScale[k] == 1 ? v : (int)Math.Round(v / 5.0, MidpointRounding.AwayFromZero); }
        return r;
    }
    // contract record: [u16 day][u16 year (1900 = none)] [u8] [u32] [club u32] 00 00 00 00 [weekly wage GBP u32]
    // expiry: FF x8 [day u16][year u16], somewhere before the record
    public static int ContractAt(int person, int club) {
        if (club < 0) return -1;
        for (int i = person - 20; i >= Math.Max(0, person - 2500); i--) {
            int k = i + 9;   // club field
            if (BitConverter.ToInt32(D, k) != club || BitConverter.ToInt32(D, k + 4) != 0) continue;
            int y = BitConverter.ToUInt16(D, i + 2); if (y < 1900 || y > 2100) continue;
            int w = BitConverter.ToInt32(D, k + 8); if (w < 0 || w > 5000000) continue;
            return i;
        }
        return -1;
    }
    public static int WageOf(int c) { return c < 0 ? -1 : BitConverter.ToInt32(D, c + 17); }
    public static string ExpiryOf(int c) {
        if (c < 0) return "";
        for (int i = c - 12; i >= Math.Max(8, c - 700); i--) {
            bool ff = true; for (int k = 1; k <= 8; k++) if (D[i - k] != 0xFF) { ff = false; break; }
            if (!ff) continue;
            int d = BitConverter.ToUInt16(D, i), y = BitConverter.ToUInt16(D, i + 2);
            if (d < 1 || d > 366 || y < 2000 || y > 2100) continue;
            return new DateTime(y, 1, 1).AddDays(d - 1).ToString("yyyy-MM-dd");
        }
        return "";
    }
    // reputation: [home u16][current u16][world u16][CA u16][PA u16], before the staff block
    public static int RepAt(int person, int ca, int pa) {
        for (int i = person - 300; i >= Math.Max(0, person - 8000); i--) {
            if (BitConverter.ToUInt16(D, i + 6) != ca || BitConverter.ToInt16(D, i + 8) != pa) continue;
            int h = BitConverter.ToUInt16(D, i), c = BitConverter.ToUInt16(D, i + 2), w = BitConverter.ToUInt16(D, i + 4);
            if (h < 1 || h > 10000 || c < 1 || c > 10000 || w < 1 || w > 10000) continue;
            bool ok = true; foreach (int v in Tendencies(i)) if (v < 1 || v > 20) { ok = false; break; }
            if (!ok) continue;   // not the real reputation/tendency block
            return i;
        }
        return -1;
    }
    // personality (1-20): 7 bytes at birth date + 23
    public static readonly string[] PersonalityNames = { "Ambition", "Loyalty", "Pressure", "Professionalism", "Sportsmanship", "Temperament", "Controversy" };
    public static int[] Personality(int person) {
        int len = BitConverter.ToInt32(D, person + 15); int b = person + 19 + len + 23;
        var r = new int[7]; for (int k = 0; k < 7; k++) r[k] = D[b + k]; return r;
    }
    // tendencies relative to reputation block (raw 1-20, except DirtinessAllowance/Versatility stored x5)
    public static readonly string[] TendencyNames = { "Versatility", "T_Attacking", "T_DefensiveLine", "T_Directness", "T_DirtinessAllowance", "T_Flexibility", "T_TriggerPress", "T_Tempo", "T_Width", "T_BuyingPlayers", "T_HardnessOfTraining", "T_MindGames", "T_SquadRotation", "T_Business", "T_Interference", "T_Resources", "T_Patience" };
    static readonly int[] TendPos =   { 63, 20, 39, 23, 60, 41, 30, 44, 45, 34, 42, 35, 43, 21, 26, 31, 29 };
    static readonly int[] TendScale = {  5,  1,  1,  1,  5,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1 };
    public static int[] Tendencies(int rep) {
        var r = new int[TendPos.Length];
        for (int k = 0; k < r.Length; k++) { int v = D[rep + TendPos[k]]; r[k] = TendScale[k] == 1 ? v : (int)Math.Round(v / 5.0, MidpointRounding.AwayFromZero); }
        return r;
    }
    public static string JobName(int code) {
        switch (code) {
            case 1: return "Player"; case 12: return "Physio"; case 16: return "Manager"; case 20: return "Assistant Manager";
            case 26: return "Fitness Coach"; case 34: return "Goalkeeping Coach"; case 50: return "Head Physio"; case 58: return "Recruitment Analyst";
            case 60: return "Performance Analyst"; case 62: return "Head Performance Analyst";
            default: return "";
        }
    }
    public static List<int> AllBlocks() { var l = new List<int>(); for (int i = 0; i < D.Length - 69; i++) if (IsBlock(i)) { l.Add(i); i += 68; } return l; }
    public static List<int> AllPersons() { var l = new List<int>(); var p = new FmPlayer(); for (int j = 0; j < D.Length - 23; j++) if (TryPerson(j, p)) l.Add(j); return l; }

    // the unpacked file is zero-padded to ~1 GB (the tar header declares a fixed size); only the data before the
    // padding is loaded, which makes every scan ~3x faster
    public static void Load(string f) {
        using (var fs = File.OpenRead(f)) {
            long n = fs.Length; var buf = new byte[1 << 22];
            while (n > 0) {
                int len = (int)Math.Min(buf.Length, n); fs.Position = n - len; int got = 0; while (got < len) got += fs.Read(buf, got, len - got);
                int k = len - 1; while (k >= 0 && buf[k] == 0) k--;
                if (k >= 0) { n = n - len + k + 1; break; }
                n -= len;
            }
            D = new byte[n + 4096]; fs.Position = 0; long r = 0; while (r < n) { int c = fs.Read(D, (int)r, (int)Math.Min(1 << 24, n - r)); if (c <= 0) break; r += c; }
        }
    }

    static bool IsBlock(int i) {
        if (i + 69 > D.Length) return false;
        bool natural = false;
        for (int k = 0; k < 15; k++) { byte v = D[i + k]; if (v < 1 || v > 20) return false; if (v == 20) natural = true; }
        if (!natural) return false;
        for (int k = 0; k < 54; k++) { byte v = D[i + 15 + k]; if (v < 1 || v > 100) return false; }
        if (Math.Max(D[i + 15 + 24], D[i + 15 + 25]) < 50) return false;   // stronger foot
        return true;
    }

    // name tables: runs of [id u32][len u32][utf8] with consecutive ids
    public static void BuildNames() {
        var utf8 = new UTF8Encoding(false, true);
        int i = 0;
        while (i + 8 < D.Length) {
            int run = 0; int j = i; uint prev = 0;
            var tmp = new List<KeyValuePair<uint, string>>();
            while (j + 8 < D.Length) {
                uint id = BitConverter.ToUInt32(D, j); int len = BitConverter.ToInt32(D, j + 4);
                if (len < 1 || len > 60 || j + 8 + len > D.Length) break;
                if (run > 0 && id != prev + 1) break;
                string s; try { s = utf8.GetString(D, j + 8, len); } catch { break; }
                bool ok = true; foreach (char c in s) if (char.IsControl(c)) { ok = false; break; }
                if (!ok) break;
                tmp.Add(new KeyValuePair<uint, string>(id, s)); prev = id; run++; j += 8 + len;
            }
            if (run >= 20) {
                var dict = new Dictionary<uint, string>(); foreach (var kv in tmp) dict[kv.Key] = kv.Value;
                Runs.Add(dict); RunStart.Add(i);
                foreach (var kv in tmp) { string old; if (Names.TryGetValue(kv.Key, out old) && old != kv.Value) NameCollisions++; Names[kv.Key] = kv.Value; }
                i = j;
            } else i++;
        }
    }

    static int FirstRun = -1, LastRun = -1;
    // the three big name tables appear in file order: first names, surnames, common names
    static void PickTables() {
        if (FirstRun >= 0) return;
        var big = new List<int>(); for (int r = 0; r < Runs.Count; r++) if (Runs[r].Count > 20000) big.Add(r);
        FirstRun = big[0]; LastRun = big[1];
    }
    static string NameOf(uint id, bool first) { PickTables(); string s; return Runs[first ? FirstRun : LastRun].TryGetValue(id, out s) ? s : null; }
    public static string PersonName(int j) { var p = new FmPlayer(); return TryPerson(j, p) ? p.Name + " b." + p.BirthYear : "(none)"; }

    // person record: [first u32] 00 [last u32] 00 FF FF FF FF 00 [len u32][common][day u16][year u16]
    static bool TryPerson(int j, FmPlayer p) {
        if (j + 23 > D.Length) return false;
        if (D[j + 4] != 0 || D[j + 9] != 0 || D[j + 14] != 0) return false;
        if (D[j + 10] != 0xFF || D[j + 11] != 0xFF || D[j + 12] != 0xFF || D[j + 13] != 0xFF) return false;
        int len = BitConverter.ToInt32(D, j + 15); if (len < 0 || len > 60) return false;
        int k = j + 19 + len; if (k + 4 > D.Length) return false;
        int day = BitConverter.ToUInt16(D, k), year = BitConverter.ToUInt16(D, k + 2);
        if (day < 1 || day > 366 || year < 1900 || year > 2100) return false;
        string first = NameOf(BitConverter.ToUInt32(D, j), true), last = NameOf(BitConverter.ToUInt32(D, j + 5), false);
        if (first == null && last == null) return false;
        p.First = first; p.Last = last; p.PersonOffset = j;
        p.Common = len > 0 ? Encoding.UTF8.GetString(D, j + 19, len) : "";
        p.BirthDay = day; p.BirthYear = year; return true;
    }

    public static List<FmPlayer> Scan(int maxGap) {
        var res = new List<FmPlayer>();
        var blocks = new List<int>();
        for (int i = 0; i < D.Length - 69; i++) if (IsBlock(i)) { blocks.Add(i); i += 68; }
        for (int b = 0; b < blocks.Count; b++) {
            int start = blocks[b] + 69, end = Math.Min(D.Length - 23, blocks[b] + maxGap);
            if (b + 1 < blocks.Count) end = Math.Min(end, blocks[b + 1]);
            var p = new FmPlayer(); p.BlockOffset = blocks[b];
            Array.Copy(D, blocks[b], p.Pos, 0, 15); Array.Copy(D, blocks[b] + 15, p.Attr, 0, 54);
            // fixed fields before the position block (from Naerland: ... A9 00 B1 00 A9 07 FF 05 PA CA 00 FF ...)
            int o = blocks[b];
            p.CA = D[o - 15]; p.PA = D[o - 16]; p.Height = BitConverter.ToUInt16(D, o - 22);
            for (int j = start; j < end; j++) if (TryPerson(j, p)) break;
            res.Add(p);
        }
        return res;
    }
}
