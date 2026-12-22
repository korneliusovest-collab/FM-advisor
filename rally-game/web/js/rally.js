// Pacenote Rally — rallies against computer crews, class leaderboards and the career.
// Pure data: no DOM. The crews' times come from each car's target time (pars.js).
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';

  // ---- career ------------------------------------------------------------------
  // Eras unlock in order. Each needs enough XP and a top-three rally finish in the era before.
  G.ERAS = ['60s', '70s', 'grB', 'grA', '90s', '00s', '10s', '20s'];
  G.XP_NEED = { '60s': 0, '70s': 300, grB: 800, grA: 1400, '90s': 2100, '00s': 2900, '10s': 3800, '20s': 4800 };
  const POS_XP = [300, 230, 180, 140, 120, 100, 85, 70, 60, 50];
  const STAGE_WIN_XP = 25;

  G.newCareer = () => ({ xp: 0, unlocked: ['club', '60s'], podium: {}, best: {} });
  // club cars are always open; everything else follows the eras
  // the one-off special opens only through the career, never with 'all cars open'
  G.classOpen = (career, cls, all) => (cls === 'special' ? career.unlocked.includes('special') : all || cls === 'club' || career.unlocked.includes(cls));
  G.nextEra = (career) => G.ERAS.find((e) => !career.unlocked.includes(e)) || null;
  // what the next era still needs: { era, xp, podiumIn, xpOk, podiumOk }
  G.nextNeeds = (career) => {
    const era = G.nextEra(career);
    if (!era) return null;
    const prev = G.ERAS[G.ERAS.indexOf(era) - 1];
    return { era, xp: G.XP_NEED[era], podiumIn: prev, xpOk: career.xp >= G.XP_NEED[era], podiumOk: (career.podium[prev] || 99) <= 3 };
  };
  // XP for a finished rally: by place, scaled by its length, plus stage wins
  G.rallyXP = (pos, nStages, stageWins) => {
    const place = Math.round((POS_XP[pos - 1] || 40) * nStages / 4);
    return { place, wins: stageWins * STAGE_WIN_XP, total: place + stageWins * STAGE_WIN_XP };
  };
  // after a rally: record it, add XP, open any eras now earned. Returns the newly opened eras.
  G.recordRally = (career, key, cls, pos, xp) => {
    career.xp += xp;
    career.podium[cls] = Math.min(career.podium[cls] || 99, pos);
    const k = key + '@' + cls;
    career.best[k] = Math.min(career.best[k] || 99, pos);
    const opened = [];
    for (let n = G.nextNeeds(career); n && n.xpOk && n.podiumOk; n = G.nextNeeds(career)) {
      career.unlocked.push(n.era);
      opened.push(n.era);
    }
    return opened;
  };

  // ---- the other crews ------------------------------------------------------------
  // Made-up crews. Skill is their pace against the target time; the best are a touch
  // quicker than a gold medal, the slowest about bronze.
  const CREWS = [
    ['Aatu Kerkelä', 'FI'], ['Linnea Brask', 'SE'], ['Mateo Ibarrola', 'ES'], ['Henri Valcourt', 'FR'],
    ['Giulia Ferrante', 'IT'], ['Oddvar Lien', 'NO'], ['Rhys Pengelly', 'GB'], ['Ana Ribeiro', 'PT'],
    ['Jonas Altdorf', 'DE'], ['Petra Holmström', 'SE'], ['Iker Zubiate', 'ES'], ['Colm Rafferty', 'IE'],
    ['Eeva Tuominen', 'FI'], ['Kenji Morioka', 'JP'], ['Lucie Darnaud', 'FR'], ['Tomasz Wielgos', 'PL'],
  ];
  const SKILL = [1.0, 1.024, 1.044, 1.064, 1.085, 1.108, 1.135, 1.165, 1.2];
  G.DIFFICULTY = { easy: 1.07, normal: 1, hard: 0.97 };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  G.parFor = (carId, stageId) => {
    const p = G.PAR && (G.PAR[carId] || G.PAR.hatch);
    return (p && p[stageId]) || 130;
  };

  // nine crews for a class; a rally picks a new seed, the leaderboards use seed 0
  G.makeField = (cls, seed) => {
    const r = G.rng((seed ^ hash(cls)) >>> 0);
    const pool = CREWS.slice();
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); const t = pool[k]; pool[k] = pool[j]; pool[j] = t; }
    const cars = G.carsInClass(cls);
    const off = Math.floor(r() * cars.length);
    return SKILL.map((sk, k) => ({ name: pool[k][0], nat: pool[k][1], car: cars[(k + off) % cars.length].id, skill: sk * (1 + (r() - 0.5) * 0.008) }));
  };
  // a crew's clean time on a stage (leaderboards)
  G.crewTime = (crew, stageId, diff) => G.parFor(crew.car, stageId) * crew.skill * (G.DIFFICULTY[diff] || 1);

  const TROUBLE = ['Spun', 'Puncture', 'Went off', 'Stalled at a hairpin', 'Overshot a junction', 'Hit a bank'];
  // a crew's time on one stage of a rally: their pace, the day's form and the odd problem
  G.crewStageTime = (crew, stageId, seed, k, diff) => {
    const r = G.rng((seed ^ hash(crew.name + '|' + stageId + '|' + k)) >>> 0);
    const form = (r() + r() + r() - 1.5) * 0.016;
    let time = G.crewTime(crew, stageId, diff) * (1 + form);
    let trouble = null;
    if (r() < 0.05) { const lost = 6 + r() * 28; time += lost; trouble = TROUBLE[Math.floor(r() * TROUBLE.length)] + ' (+' + Math.round(lost) + 's)'; }
    return { time, trouble };
  };

  // ---- a rally in progress -------------------------------------------------------------
  // run: { key, name, stages: [ids], cls, car, seed, diff, idx, times: [player], restarts, field }
  G.newRun = (opts) => Object.assign({ idx: 0, times: [], restarts: 0, inStage: false, seed: (Math.random() * 2 ** 31) >>> 0 }, opts, {
    field: G.makeField(opts.cls, opts.seed != null ? opts.seed : (opts.seed = (Math.random() * 2 ** 31) >>> 0)),
  });
  // every crew's times for the stages driven so far; the player is the entry with you: true
  G.runEntries = (run, playerName) => {
    const n = run.times.length;
    const crews = run.field.map((c) => {
      const st = run.stages.slice(0, n).map((id, k) => G.crewStageTime(c, id, run.seed, k, run.diff));
      return { name: c.name, nat: c.nat, car: c.car, times: st.map((x) => x.time), trouble: st.map((x) => x.trouble) };
    });
    crews.push({ name: playerName || 'You', you: true, car: run.car, times: run.times.slice(), trouble: [] });
    for (const e of crews) e.total = e.times.reduce((a, b) => a + b, 0);
    return crews;
  };
  // overall order after the stages driven so far
  G.standings = (entries) => entries.slice().sort((a, b) => a.total - b.total);
  // order on stage k
  G.stageOrder = (entries, k) => entries.slice().sort((a, b) => a.times[k] - b.times[k]);
})(PR);
