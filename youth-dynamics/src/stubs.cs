using System; using System.Collections.Generic;
// Filled in once the calibration saves show where FM keeps these values.
public static class Infrastructure {
    public static Func<int, double> Apply(List<YdPlayer> players, Dictionary<int, int> clubNation, YdState st, YdConfig cfg, int today, List<string> log) { return c => 0.5; }
}
public static class Nations {
    public static void Apply(List<YdPlayer> players, Dictionary<int, int> clubNation, YdState st, YdConfig cfg, int today, List<string> log) { }
}
