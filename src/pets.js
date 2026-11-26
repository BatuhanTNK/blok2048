/* Pet economy: profile and game snapshots share one atomic localStorage write. */
const BlokPets = (() => {
  const KEY = 'blok2048.progress.v1';
  const ENERGY_PER_TRAY = .5;
  const RECOVERY_MS = 15000;
  // Balanced long-term progression (~3-4 games for Lv. 2, ~55 games + multi-day offline training for Lv. 10).
  const XP_CURVE = [1200, 1600, 2000, 2400, 2800, 3200, 3600, 4200, 5000];
  const PATI_CURVE = [50, 70, 95, 125, 160, 200, 245, 295, 360];
  const UPGRADE_MINUTES = [15, 30, 60, 120, 180, 240, 360, 480, 720];
  const catalog = {
    fox: { name: 'Poyraz', animal: 'Tilki', icon: '🦊', price: 0 },
    owl: { name: 'Bilge', animal: 'Baykuş', icon: '🦉', price: 240 },
    squirrel: { name: 'Fındık', animal: 'Sincap', icon: '🐿️', price: 320 }
  };
  const fresh = () => ({ version: 1, wallet: 0, selected: 'fox', pets: { fox: { level: 1, xp: 0, energy: 100, sleepAt: null, epoch: 0, upgradeStart: null, upgradeUntil: null } }, games: {} });
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
  if (!data || data.version !== 1 || !data.pets || !data.games || !Number.isFinite(data.wallet)) data = fresh();
  function commit() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (_) { document.getElementById('petSaveError')?.removeAttribute('hidden'); return false; }
  }
  function energy(p, now = Date.now()) { return Math.min(100, p.energy + (p.sleepAt === null ? 0 : Math.max(0, now - p.sleepAt) / RECOVERY_MS)); }
  function restMinutes(p, now = Date.now()) { return Math.ceil((100 - energy(p, now)) * RECOVERY_MS / 60000); }
  function bonus(level) { return Math.round(5 + (level - 1) * 10 / 9) / 100; }
  function description(id, level) {
    if (id === 'fox') return 'Başlangıç +1 kaydırma' + (level >= 5 ? ' · Depo 3' : '') + (level >= 10 ? ' · 1 tepsi daha erken kaydırma' : '');
    return '+' + Math.round(bonus(level) * 100) + '% ' + (id === 'owl' ? 'skor' : 'patili parça şansı');
  }
  const cost = level => (level >= 1 && level <= PATI_CURVE.length) ? PATI_CURVE[level - 1] : 0;
  const needed = level => (level >= 1 && level <= XP_CURVE.length) ? XP_CURVE[level - 1] : 0;
  const upgradeDurationMs = level => (level >= 1 && level <= UPGRADE_MINUTES.length) ? UPGRADE_MINUTES[level - 1] * 60000 : 0;
  function isUpgrading(p, now = Date.now()) {
    return !!(p && p.level < 10 && Number.isFinite(p.upgradeUntil) && now < p.upgradeUntil);
  }
  function upgradeRemainingMs(p, now = Date.now()) {
    if (!p || p.level >= 10 || !Number.isFinite(p.upgradeUntil)) return 0;
    const maxMs = upgradeDurationMs(p.level);
    return Math.max(0, Math.min(maxMs, p.upgradeUntil - now));
  }
  function upgradeProgress(p, now = Date.now()) {
    if (!p || p.level >= 10 || !Number.isFinite(p.upgradeUntil)) return 0;
    const total = Math.max(1, (Number.isFinite(p.upgradeStart) && p.upgradeUntil > p.upgradeStart) ? (p.upgradeUntil - p.upgradeStart) : upgradeDurationMs(p.level));
    return Math.max(0, Math.min(1, 1 - upgradeRemainingMs(p, now) / total));
  }
  function formatDuration(ms, compact = false) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    if (compact) {
      const mins = Math.max(1, Math.round(ms / 60000));
      const h = Math.floor(mins / 60), m = mins % 60;
      if (h > 0 && m > 0) return h + ' sa ' + m + ' dk';
      if (h > 0) return h + ' sa';
      return mins + ' dk';
    }
    if (totalSec < 60) return totalSec + ' sn';
    const totalMin = Math.floor(totalSec / 60), sec = totalSec % 60;
    if (totalMin < 60) return totalMin + ' dk' + (sec ? ' ' + sec + ' sn' : '');
    const h = Math.floor(totalMin / 60), m = totalMin % 60;
    return h + ' sa' + (m ? ' ' + m + ' dk' : '');
  }
  function syncUpgrades(now = Date.now()) {
    const completed = [];
    for (const [id, p] of Object.entries(data.pets)) {
      if (!p || !Number.isFinite(p.upgradeUntil)) continue;
      if (p.level >= 10) { p.upgradeStart = null; p.upgradeUntil = null; continue; }
      if (now >= p.upgradeUntil) {
        p.level = Math.min(10, p.level + 1);
        p.upgradeStart = null;
        p.upgradeUntil = null;
        completed.push(id);
      }
    }
    return completed;
  }
  // Complete any offline training that finished while the game was closed.
  if (syncUpgrades().length) commit();
  function active(g) {
    const p = g.pet && data.pets[g.pet.id];
    return !!(p && g.pet.active && p.sleepAt === null && p.epoch === g.pet.epoch);
  }
  function tune(g) {
    const on = active(g);
    if (g.pet && !on) g.pet.active = false;
    g.tune.slideCap = on && g.pet.id === 'fox' && g.pet.level >= 5 ? 3 : 2;
    g.tune.slideTrayTarget = g.size - (on && g.pet.id === 'fox' && g.pet.level >= 10 ? 1 : 0);
    g.tune.firstSlideTrayTarget = BlokCore.difficultyBySize[g.size].firstSlideTrays - (on && g.pet.id === 'fox' && g.pet.level >= 10 ? 1 : 0);
    const target = g.firstSlideDone ? g.tune.slideTrayTarget : g.tune.firstSlideTrayTarget;
    g.slideProgress = Math.min(g.slideProgress, target);
  }
  function canRecall(g) {
    const p = g.pet && data.pets[g.pet.id];
    return !!(p && !g.over && !active(g) && p.sleepAt === null && energy(p) > 0);
  }
  function recall(g) {
    if (!canRecall(g)) return false;
    // Resume the original companion and level, never replay new-game rewards.
    g.pet.epoch = data.pets[g.pet.id].epoch;
    g.pet.active = true;
    g.petRestNotice = false;
    tune(g);
    return true;
  }
  function attach(g) {
    if (syncUpgrades().length) commit();
    const id = data.selected, p = data.pets[id];
    if (p && p.sleepAt === null && energy(p) > 0) {
      g.pet = { id, level: p.level, epoch: p.epoch, active: true };
      g.petRun = true;
      if (id === 'fox') { g.slides = 1; g.slidesEarned = 1; }
    }
    tune(g);
    g.paws = new Array(g.board.length).fill(false);
    stampTray(g);
  }
  function pawChance(g) {
    return .08 * (active(g) && g.pet.id === 'squirrel' ? 1 + bonus(g.pet.level) : 1);
  }
  function stampTray(g) {
    for (const piece of g.tray) {
      if (!piece || Number.isInteger(piece.pawCell)) continue;
      piece.pawCell = g.rng() < pawChance(g) ? Math.floor(g.rng() * piece.cells.length) : -1;
    }
  }
  function collectPaws(g, res, placement, pawCell = -1) {
    let marks = (g.paws || new Array(g.board.length).fill(false)).slice();
    res.pawAwards = [];
    const collect = (indices, at) => {
      const count = indices.reduce((n,i) => n + (marks[i] ? 1 : 0), 0);
      for (const i of indices) marks[i] = false;
      if (count) res.pawAwards.push({at, count});
    };
    if (placement) {
      if (pawCell >= 0 && pawCell < res.placed.length) marks[res.placed[pawCell]] = true;
    } else {
      const moved = new Array(marks.length).fill(false);
      for (const move of res.moves) {
        if (move.merged) collect(move.from, move.to);
        else moved[move.to] = !!marks[move.from[0]];
      }
      marks = moved;
    }
    for (const merge of (placement ? res.merges : res.lineMerges)) collect([merge.at, merge.gone], merge.at);
    g.paws = marks;
    res.patiGained = res.pawAwards.reduce((n,a) => n + a.count, 0);
    data.wallet += res.patiGained;
    g.collectedPati = (g.collectedPati || 0) + res.patiGained;
  }
  function reward(g, res, placement, pawCell = -1) {
    tune(g);
    collectPaws(g, res, placement, pawCell);
    const on = active(g), id = on ? g.pet.id : null;
    if (id === 'owl') {
      g.petScoreFraction = (g.petScoreFraction || 0) + res.gained.total * bonus(g.pet.level);
      const extra = Math.floor(g.petScoreFraction + 1e-9);
      g.petScoreFraction -= extra; g.score += extra; res.gained.total += extra;
    }
    if (!placement) return;
    const base = ({ 5: 10, 6: 8, 7: 6, 8: 5 })[g.size] / 3;
    if (on) {
      const p = data.pets[id];
      p.xp += base;
      p.energy = Math.max(0, p.energy - ENERGY_PER_TRAY / 3);
      if (p.energy < 1e-8) p.energy = 0;
      if (p.energy === 0 && res.refilled) {
        g.pet.active = false; g.petRestNotice = true;
        p.sleepAt = Date.now(); p.epoch++;
        tune(g);
      }
    }
    if (res.refilled) stampTray(g);
  }
  function action(kind, id, now = Date.now()) {
    syncUpgrades(now);
    const c = catalog[id], p = data.pets[id];
    if (!c && kind !== 'none') return;
    if (kind === 'buy' && !p && data.wallet >= c.price) {
      data.wallet -= c.price;
      data.pets[id] = { level: 1, xp: 0, energy: 100, sleepAt: null, epoch: 0, upgradeStart: null, upgradeUntil: null };
    }
    if (kind === 'select' && p && p.sleepAt === null && energy(p, now) > 0) data.selected = id;
    if (kind === 'none') data.selected = null;
    if (kind === 'upgrade' && p && p.level < 10 && !isUpgrading(p, now) && p.xp + 1e-8 >= needed(p.level) && data.wallet + 1e-8 >= cost(p.level)) {
      data.wallet = Math.max(0, data.wallet - cost(p.level));
      p.xp = Math.max(0, p.xp - needed(p.level));
      const dur = upgradeDurationMs(p.level);
      if (dur > 0) {
        p.upgradeStart = now;
        p.upgradeUntil = now + dur;
      } else {
        p.level++;
      }
    }
    if (kind === 'sleep' && p && p.sleepAt === null) { p.sleepAt = now; p.epoch++; }
    if (kind === 'wake' && p && p.sleepAt !== null) { p.energy = energy(p, now); p.sleepAt = null; }
  }
  return {
    data, catalog, commit, energy, restMinutes, bonus, description,
    cost, needed, upgradeDurationMs, isUpgrading, upgradeRemainingMs, upgradeProgress, formatDuration, syncUpgrades,
    active, tune, attach, reward, action, canRecall, recall, pawChance, stampTray, collectPaws
  };
})();
