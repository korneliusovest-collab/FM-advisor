// FM27 Youth Dynamics - the rules engine.
// Runs on a saved game while FM is closed: reads the save, applies the rules below, writes the save back.
// Everything it changes is listed in a report, and the save is backed up before every write.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;

public class YdConfig
{
    public Dictionary<string, string> V = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    public static YdConfig Load(string path)
    {
        var c = new YdConfig();
        if (path != null && File.Exists(path))
            foreach (var raw in File.ReadAllLines(path))
            {
                string l = raw.Trim(); int h = l.IndexOf('#'); if (h >= 0) l = l.Substring(0, h).Trim();
                int e = l.IndexOf('='); if (e <= 0) continue;
                c.V[l.Substring(0, e).Trim()] = l.Substring(e + 1).Trim();
            }
        return c;
    }
    public double D(string k, double def) { string s; double v; return V.TryGetValue(k, out s) && double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out v) ? v : def; }
    public bool B(string k, bool def) { string s; if (!V.TryGetValue(k, out s)) return def; s = s.ToLowerInvariant(); return s == "true" || s == "yes" || s == "1" || s == "on"; }
    public string S(string k, string def) { string s; return V.TryGetValue(k, out s) ? s : def; }
}

// What the mod remembers between runs, per save: the potential each player started with (to cap the total change),
// their ability at the last run (to see who is developing), and the starting youth ratings / facilities.
public class YdState
{
    public string LastDate = "";
    public Dictionary<long, int[]> Players = new Dictionary<long, int[]>();   // id -> { startPA, lastCA, lastPA, lastDateDays }
    public Dictionary<string, int> Baseline = new Dictionary<string, int>();  // "nation:<id>:youth" / "club:<id>:<field>" -> starting value
    public Dictionary<string, double> Carry = new Dictionary<string, double>(); // fractional progress carried to the next run

    public static YdState Load(string path)
    {
        var s = new YdState(); if (!File.Exists(path)) return s;
        foreach (var l in File.ReadAllLines(path))
        {
            var f = l.Split(',');
            if (f[0] == "date" && f.Length > 1) s.LastDate = f[1];
            else if (f[0] == "p" && f.Length >= 6) s.Players[long.Parse(f[1])] = new[] { int.Parse(f[2]), int.Parse(f[3]), int.Parse(f[4]), int.Parse(f[5]) };
            else if (f[0] == "b" && f.Length >= 3) s.Baseline[f[1]] = int.Parse(f[2]);
            else if (f[0] == "c" && f.Length >= 3) s.Carry[f[1]] = double.Parse(f[2], CultureInfo.InvariantCulture);
        }
        return s;
    }
    public void Save(string path)
    {
        var sb = new StringBuilder();
        sb.AppendLine("date," + LastDate);
        foreach (var kv in Players) sb.AppendLine("p," + kv.Key + "," + string.Join(",", kv.Value));
        foreach (var kv in Baseline) sb.AppendLine("b," + kv.Key + "," + kv.Value);
        foreach (var kv in Carry) sb.AppendLine("c," + kv.Key + "," + kv.Value.ToString("0.####", CultureInfo.InvariantCulture));
        File.WriteAllText(path, sb.ToString());
    }
}

public class YdPlayer
{
    public long Id; public string Name; public int BirthYear, Club, Nation = -1;
    public int Block, RepBlock, Person;     // offsets in the save data
    public int CA, PA, Det, Wor; public int Ambition, Professionalism;
    public bool FirstTeam;
}

public static class YouthDynamics
{
    public static List<string> Log = new List<string>();
    static void L(string s) { Log.Add(s); }

    // Ages: FM regens arrive at 15-16, and potential is mostly settled by 24.
    static double AgeWeight(int age)
    {
        if (age <= 17) return 1.0; if (age <= 19) return 0.8; if (age <= 21) return 0.55; if (age <= 23) return 0.3; return 0;
    }

    public static int DaysOf(string iso) { DateTime d; return DateTime.TryParseExact(iso, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out d) ? (int)(d - new DateTime(2000, 1, 1)).TotalDays : -1; }

    public static List<YdPlayer> ReadPlayers(out Dictionary<int, int> clubNation)
    {
        FmScan.BuildNames();
        var raw = FmScan.Scan(20000);
        var clubs = FmScan.ClubTable();
        clubNation = new Dictionary<int, int>(); var parent = new Dictionary<int, int>();
        foreach (var c in clubs) if (!clubNation.ContainsKey(c.Id)) clubNation[c.Id] = c.Nation;
        foreach (var c in clubs) foreach (var t in c.Teams) if (!clubNation.ContainsKey(t) && !parent.ContainsKey(t)) parent[t] = c.Id;
        var res = new List<YdPlayer>(); var clubOfId = new Dictionary<uint, int>();
        foreach (var p in raw)
        {
            if (p.PersonOffset == 0) continue;
            var rep = FmScan.PlayerRep(p.BlockOffset); if (rep == null) continue;
            long id = FmScan.PlayerId(p.PersonOffset); if (id <= 0) continue;
            int club = FmScan.ClubOf(p.PersonOffset); int pc; if (parent.TryGetValue(club, out pc)) club = pc;
            var pers = FmScan.Personality(p.PersonOffset);
            var y = new YdPlayer
            {
                Id = id, Name = p.Name, BirthYear = p.BirthYear, Club = club, Block = p.BlockOffset, RepBlock = p.BlockOffset - 30, Person = p.PersonOffset,
                CA = rep[3], PA = rep[4], Det = (int)Math.Round(p.Attr[51] / 5.0), Wor = (int)Math.Round(p.Attr[29] / 5.0),
                Ambition = pers[0], Professionalism = pers[3]
            };
            int nat; if (clubNation.TryGetValue(club, out nat)) y.Nation = nat;
            res.Add(y); if (!clubOfId.ContainsKey((uint)id)) clubOfId[(uint)id] = club;
        }
        // first-team squads: a player listed in his club's first squad list counts as getting senior football
        var seen = new HashSet<int>(); var first = new HashSet<long>();
        foreach (var t in FmScan.TeamLists(clubOfId))
        {
            var f = t.Split('|'); int club = int.Parse(f[0]); if (!seen.Add(club)) continue;   // the first list of a club is its first team
            foreach (var s in f[3].Split(',')) first.Add(long.Parse(s));
        }
        foreach (var y in res) y.FirstTeam = first.Contains(y.Id);
        return res;
    }

    // Potential. Each run, a young player can gain potential when he
    //   - has the mentality: professionalism, ambition, determination and work rate (drive, 0-1),
    //   - is looked after: his club's coaching and facilities (care, 0-1; 0.5 until the facility fields are mapped),
    //   - plays and develops: in the first-team squad, and his ability went up since the last run (football, 0-1),
    //   - is pressing against his ceiling: the closer his CA is to his PA, the more the gain matters.
    // The expected gain is per season and scaled by the days since the last run; fractions carry over.
    public static void Potential(List<YdPlayer> players, YdState st, YdConfig cfg, int today, Func<int, double> care, Random rng)
    {
        double maxPerSeason = cfg.D("potential_max_gain_per_season", 10);
        int lifetimeCap = (int)cfg.D("potential_max_total_gain", 25);
        bool decline = cfg.B("potential_allow_decline", true);
        double declinePerSeason = cfg.D("potential_max_loss_per_season", 4);
        int lowerCap = (int)cfg.D("potential_max_total_loss", 10);
        int ageLimit = (int)cfg.D("potential_max_age", 23);
        int year = new DateTime(2000, 1, 1).AddDays(today).Year;
        int changed = 0;
        foreach (var p in players)
        {
            int age = year - p.BirthYear;
            int[] s; bool known = st.Players.TryGetValue(p.Id, out s);
            if (!known) { s = new[] { p.PA, p.CA, p.PA, today }; st.Players[p.Id] = s; }
            if (p.PA <= 0 || age > ageLimit || age < 14) { s[1] = p.CA; s[2] = p.PA; s[3] = today; continue; }
            double days = known ? Math.Max(0, today - s[3]) : cfg.D("first_run_days", 30);
            double season = Math.Min(days / 365.0, 1.0);
            if (season <= 0) continue;

            double drive = (p.Professionalism * 1.2 + p.Ambition + p.Det + p.Wor * 0.8) / 80.0;   // 0.05 - 1
            double caGrowth = known && days > 0 ? (p.CA - s[1]) * 365.0 / days : 6;              // CA points per season
            double football = (p.FirstTeam ? 0.6 : 0.25) + Math.Max(0, Math.Min(0.4, caGrowth / 25.0));
            double c = care(p.Club);
            double ceiling = p.CA >= p.PA - 10 ? 1.0 : p.CA >= p.PA - 25 ? 0.8 : 0.6;
            double quality = Math.Pow(Math.Max(0, Math.Min(1, (drive - 0.5) / 0.3)), 1.2);         // average mentality or worse: no gain
            double exp = maxPerSeason * AgeWeight(age) * quality * (0.5 * football + 0.5 * c) * ceiling * season;

            double loss = 0;
            if (decline && drive < 0.4 && !p.FirstTeam && caGrowth < 3) loss = declinePerSeason * AgeWeight(age) * Math.Min(1, (0.4 - drive) / 0.2) * season;

            string key = "pa:" + p.Id; double carry; st.Carry.TryGetValue(key, out carry);
            carry += exp - loss;
            int step = (int)Math.Truncate(carry);
            // randomness: a player sometimes gets his point a little early, so the change isn't a fixed schedule
            if (step == 0 && Math.Abs(carry) > 0.5 && rng.NextDouble() < Math.Abs(carry) - 0.5) step = Math.Sign(carry);
            int newPa = p.PA + step;
            newPa = Math.Min(newPa, Math.Min(200, s[0] + lifetimeCap));
            newPa = Math.Max(newPa, Math.Max(p.CA, s[0] - lowerCap));
            if (newPa != p.PA)
            {
                carry -= step;
                L(string.Format("PA {0} ({1}, age {2}, club {3}): {4} -> {5}  [drive {6:0.00}, football {7:0.00}, care {8:0.00}]", p.Name, p.Id, age, p.Club, p.PA, newPa, drive, football, c));
                WritePA(p, newPa); p.PA = newPa; changed++;
            }
            st.Carry[key] = Math.Max(-1, Math.Min(1.5, carry));
            s[1] = p.CA; s[2] = p.PA; s[3] = today;
        }
        L("potential: " + changed + " players changed");
    }


    // One pass over a save. dryRun: compute and report, don't write.
    public static string Run(string savePath, string configPath, string statePath, bool dryRun)
    {
        Log.Clear();
        var cfg = YdConfig.Load(configPath);
        var st = YdState.Load(statePath);
        var save = FmSaveFile.Load(savePath); FmScan.D = save.Data;
        Dictionary<int, int> clubNation;
        var players = ReadPlayers(out clubNation);
        int maxBy = players.Count == 0 ? 2010 : players.Max(p => p.BirthYear);
        string date = FmScan.GuessToday(maxBy + 13, maxBy + 18);
        int today = DaysOf(date);
        if (today < 0) throw new Exception("could not work out the game date");
        L("save: " + Path.GetFileName(savePath) + "   game date: " + date + "   last run: " + (st.LastDate == "" ? "never" : st.LastDate));
        if (st.LastDate != "" && DaysOf(st.LastDate) > today) L("note: this save is older than the last run - the state is reused as is");
        var rng = new Random(today);
        var care = Infrastructure.Apply(players, clubNation, st, cfg, today, Log);
        Nations.Apply(players, clubNation, st, cfg, today, Log);
        if (cfg.B("potential_enabled", true)) Potential(players, st, cfg, today, care, rng);
        st.LastDate = date;
        if (!dryRun)
        {
            int files = save.Save(savePath);
            st.Save(statePath);
            L("save written (" + files + " internal files changed)");
        }
        else L("dry run: nothing written");
        return string.Join(Environment.NewLine, Log);
    }

    // The game keeps PA in the player's reputation block (i16 right after CA).
    public static void WritePA(YdPlayer p, int pa)
    {
        var b = BitConverter.GetBytes((short)pa);
        FmScan.D[p.RepBlock + 8] = b[0]; FmScan.D[p.RepBlock + 9] = b[1];
    }
}
