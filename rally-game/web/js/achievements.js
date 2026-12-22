// Pacenote Rally — achievements, from a first stage to the Newey Special.
// Pure data: no DOM. Most are worked out from what is saved (best times, rally
// results, career); a few come from events (a stage or rally just finished) or
// running stats (distance, longest jump, top speed).
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';
  const GOLD = 1.04, BRONZE = 1.3;
  G.TIERS = [
    { name: 'Bronze', col: '#c27a45' },
    { name: 'Silver', col: '#c9ced6' },
    { name: 'Gold', col: '#f2c230' },
    { name: 'Platinum', col: '#8fd8ee' },
  ];

  // c: { store, career, st (stats), ev (what just happened, may be empty) }
  const bests = (c) => Object.keys(c.store.best).map((k) => {
    const [stage, car] = k.split('@');
    return { stage, car: car || 'hatch', time: (c.store.best[k] || {}).time };
  }).filter((b) => b.time > 0 && G.STAGES.some((d) => d.id === b.stage));
  const within = (b, f) => b.time <= G.parFor(b.car, b.stage) * f;
  const goldStages = (c) => new Set(bests(c).filter((b) => within(b, GOLD)).map((b) => b.stage));
  const results = (c) => Object.keys(c.career.best).map((k) => { const [key, cls] = k.split('@'); return { key, cls, pos: c.career.best[k] }; });
  const countries = (c, maxPos) => new Set(results(c).filter((r) => r.pos <= maxPos && G.RALLIES.some((x) => x.id === r.key)).map((r) => r.key)).size;
  const mainClasses = () => G.CLASSES.filter((k) => k.id !== 'special');
  const classWins = (c) => new Set(results(c).filter((r) => r.pos === 1 && r.cls !== 'special').map((r) => r.cls)).size;
  const carsDriven = (c) => new Set(bests(c).map((b) => b.car).filter((id) => G.carById(id).cls !== 'special')).size;
  const mainCars = () => G.CARS.filter((k) => k.cls !== 'special').length;
  const has = (c, era) => c.career.unlocked.includes(era);
  const ev = (c, k) => c.ev && c.ev[k];
  const rallyWin = (c) => ev(c, 'rally') && c.ev.rally.pos === 1;
  const n = (v) => v.toLocaleString('en-GB');

  // tier 0 bronze … 3 platinum. test(c) -> earned; prog(c) -> [have, need] for the list.
  // live: also checked while driving.
  G.ACHIEVEMENTS = [
    { id: 'firstStage', tier: 0, name: 'Off the line', text: 'Finish a stage.', test: (c) => bests(c).length > 0 },
    { id: 'medal', tier: 0, name: 'Medallist', text: 'Earn a medal on a stage.', test: (c) => bests(c).some((b) => within(b, BRONZE)) },
    { id: 'clean', tier: 0, name: 'Clean run', text: 'Finish a stage without a penalty.', test: (c) => ev(c, 'stage') && c.ev.stage.penalty === 0 },
    { id: 'firstRally', tier: 0, name: 'Full distance', text: 'Finish a rally.', test: (c) => results(c).length > 0 },
    { id: 'air25', tier: 0, live: true, name: 'Airborne', text: 'Fly 25 m in one jump.', test: (c) => c.st.maxAir >= 25, prog: (c) => [Math.floor(c.st.maxAir), 25, 'm'] },
    { id: 'km50', tier: 0, name: 'Mileage', text: 'Finish 50 km of stages.', test: (c) => c.st.km >= 50, prog: (c) => [Math.floor(c.st.km), 50, 'km'] },

    { id: 'gold', tier: 1, name: 'Gold standard', text: 'Earn a gold medal.', test: (c) => goldStages(c).size > 0 },
    { id: 'podium', tier: 1, name: 'Podium', text: 'Finish a rally in the top three.', test: (c) => results(c).some((r) => r.pos <= 3) },
    { id: 'era70', tier: 1, name: 'Seventies', text: 'Unlock the 1970s cars.', test: (c) => has(c, '70s') },
    { id: 'kmh160', tier: 1, live: true, name: 'Flat out', text: 'Reach 160 km/h.', test: (c) => c.st.maxKmh >= 160, prog: (c) => [Math.floor(c.st.maxKmh), 160, 'km/h'] },
    { id: 'custom5', tier: 1, name: 'Long day', text: 'Finish a custom rally of five stages.', test: (c) => ev(c, 'rally') && c.ev.rally.key === 'custom' && c.ev.rally.n === 5 },
    { id: 'xp1000', tier: 1, name: 'Experienced', text: 'Earn 1,000 XP.', test: (c) => c.career.xp >= 1000, prog: (c) => [c.career.xp, 1000, 'XP'] },

    { id: 'win', tier: 2, name: 'Winner', text: 'Win a rally.', test: (c) => results(c).some((r) => r.pos === 1) },
    { id: 'eraB', tier: 2, name: 'Group B', text: 'Unlock the Group B cars.', test: (c) => has(c, 'grB') },
    { id: 'goldRush', tier: 2, name: 'Gold rush', text: 'Gold on all four stages of one country.', test: (c) => { const g = goldStages(c); return G.RALLIES.some((r) => G.STAGES.filter((d) => d.rally === r.id).every((d) => g.has(d.id))); } },
    { id: 'globe', tier: 2, name: 'Globetrotter', text: 'Finish a rally in all four countries.', test: (c) => countries(c, 99) >= 4, prog: (c) => [countries(c, 99), 4] },
    { id: 'flawless', tier: 2, name: 'Flawless', text: 'Win a rally without a restart or a recovery.', test: (c) => rallyWin(c) && !c.ev.rally.dirty },
    { id: 'comeback', tier: 2, name: 'Comeback', text: 'Win a rally after being outside the top three.', test: (c) => rallyWin(c) && c.ev.rally.worst > 3 },
    { id: 'air50', tier: 2, live: true, name: 'Big air', text: 'Fly 50 m in one jump.', test: (c) => c.st.maxAir >= 50, prog: (c) => [Math.floor(c.st.maxAir), 50, 'm'] },
    { id: 'era90', tier: 2, name: 'World Rally Car', text: 'Unlock the 1990s cars.', test: (c) => has(c, '90s') },
    { id: 'km250', tier: 2, name: 'Long haul', text: 'Finish 250 km of stages.', test: (c) => c.st.km >= 250, prog: (c) => [Math.floor(c.st.km), 250, 'km'] },
    { id: 'xp5000', tier: 2, name: 'Veteran', text: 'Earn 5,000 XP.', test: (c) => c.career.xp >= 5000, prog: (c) => [c.career.xp, 5000, 'XP'] },

    { id: 'sweep', tier: 3, name: 'Clean sweep', text: 'Fastest on every stage of a rally of three stages or more.', test: (c) => ev(c, 'rally') && c.ev.rally.n >= 3 && c.ev.rally.wins === c.ev.rally.n },
    { id: 'hard', tier: 3, name: 'Against the best', text: 'Win a rally with rival crews on Hard.', test: (c) => rallyWin(c) && c.ev.rally.diff === 'hard' },
    { id: 'kmh180', tier: 3, live: true, name: 'Warp speed', text: 'Reach 180 km/h.', test: (c) => c.st.maxKmh >= 180, prog: (c) => [Math.floor(c.st.maxKmh), 180, 'km/h'] },
    { id: 'allEras', tier: 3, name: 'Every era', text: 'Unlock every era of cars.', test: (c) => G.ERAS.every((e) => has(c, e)), prog: (c) => [G.ERAS.filter((e) => has(c, e)).length, G.ERAS.length, 'eras'] },
    { id: 'slam', tier: 3, name: 'Grand slam', text: 'Win a rally in all four countries.', test: (c) => countries(c, 1) >= 4, prog: (c) => [countries(c, 1), 4] },
    { id: 'gold16', tier: 3, name: 'Golden sixteen', text: 'Gold on all 16 stages.', test: (c) => goldStages(c).size >= G.STAGES.length, prog: (c) => [goldStages(c).size, G.STAGES.length] },
    { id: 'classWins', tier: 3, name: 'Champion of every era', text: 'Win a rally in every class.', test: (c) => classWins(c) >= mainClasses().length, prog: (c) => [classWins(c), mainClasses().length, 'classes'] },
    { id: 'garage', tier: 3, name: 'Full garage', text: 'Finish a stage in every car.', test: (c) => carsDriven(c) >= mainCars(), prog: (c) => [carsDriven(c), mainCars(), 'cars'] },
  ];
  G.achProgressText = (p) => `${n(Math.min(p[0], p[1]))} / ${n(p[1])}${p[2] ? ' ' + p[2] : ''}`;

  // newly earned achievements (and records them with the date)
  G.checkAchievements = (c, liveOnly) => {
    const got = c.store.ach, out = [];
    for (const a of G.ACHIEVEMENTS) if (!got[a.id] && (!liveOnly || a.live) && a.test(c)) { got[a.id] = Date.now(); out.push(a); }
    return out;
  };

  // the Newey Special: a win in all four countries, every era and every achievement
  G.neweyNeeds = (c) => {
    const got = G.ACHIEVEMENTS.filter((a) => c.store.ach[a.id]).length;
    const w = countries(c, 1), e = G.ERAS.filter((x) => has(c, x)).length;
    return { wins: w, eras: e, ach: got, ok: w >= 4 && e >= G.ERAS.length && got >= G.ACHIEVEMENTS.length };
  };
})(PR);
