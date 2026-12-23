// The practice cauldron: a small liquid simulation, and the SVG paths that draw
// it. It knows nothing of React; components/Cauldron.tsx runs and renders it.
//
// Coordinates are the cauldron's own units: the pot is 240 wide and stands on
// the ground at y = 238, with its lip at y = 83. Speeds are per second.

export type CauldronEvent =
  // A correct single note, dropped in from (x, y); `level` of 5 is full.
  | { kind: 'note'; level: number; x?: number; y?: number }
  // A correct melody note; `swell` is how much of the tune is done, 0 to 1.
  | { kind: 'swell'; swell: number; x?: number; y?: number }
  // The last note of a melody: the pot boils over when it lands.
  | { kind: 'boil'; x?: number; y?: number }
  // One note of the finished melody being played back.
  | { kind: 'beat' }
  // The pot goes quietly to a level, ending a boil-over if there is one.
  | { kind: 'settle'; level: number }
  | { kind: 'miss' };

export const CAULDRON_LINES = 5;
export const CAULDRON_CX = 120;
const LIP_Y = 83;
const GROUND_Y = 238;
const FULL_DEPTH = 33; // how far below the lip an empty pot's surface sits
const POUR_END = 121; // the foot of the pot, measured down from the lip
const STEP = 1 / 60;

type Pt = [number, number];
type Falling = {
  event: CauldronEvent;
  x0: number;
  y0: number;
  x1: number;
  x: number;
  y: number;
  v: number;
  rot: number;
};
type Drop = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  outside?: boolean;
};
type Puff = {
  x: number;
  y: number;
  r: number;
  vx: number;
  age: number;
  life: number;
};
type Floating = {
  x: number;
  y: number;
  age: number;
  life: number;
  phase: number;
  flag: boolean;
};
type Runner = {
  u: number;
  w: number;
  len: number;
  v: number;
  delay: number;
  max: number;
  next: number;
};
type Pour = {
  t: number;
  top: number; // how far the tail of a draining spill has run down
  burst: boolean;
  draining: boolean;
  runners: Runner[];
};

// Where the spill runs down the pot: position, width, speed, delay, reach.
const RUNNERS: [number, number, number, number, number][] = [
  [-0.9, 0.05, 74, 0.5, 78],
  [-0.68, 0.11, 104, 0.2, 124],
  [-0.46, 0.055, 66, 0.75, 56],
  [-0.22, 0.13, 122, 0.12, 124],
  [0.04, 0.07, 58, 0.9, 88],
  [0.27, 0.05, 90, 0.45, 46],
  [0.47, 0.14, 110, 0.28, 124],
  [0.72, 0.06, 80, 0.65, 70],
  [0.9, 0.07, 96, 0.35, 116],
];

// Flame tongues: position, height, width.
const TONGUES: [number, number, number][] = [
  [-2, 0.62, 0.9],
  [-1.05, 0.86, 1.05],
  [0.1, 1, 1.25],
  [1.15, 0.74, 1],
  [2, 0.92, 0.85],
];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const rnd = (a: number, b: number) => a + (b - a) * Math.random();
const arch = (u: number) => Math.sqrt(Math.max(0, 1 - u * u));
const f1 = (n: number) => n.toFixed(1);

// Half the pot's width, from the neck (v = 0) to the base (v = 1): a smooth
// curve through these points.
const PROFILE: Pt[] = [
  [0, 80],
  [0.14, 87],
  [0.42, 99],
  [0.68, 95],
  [0.87, 79],
  [1, 58],
];
function girth(v: number): number {
  let i = 0;
  while (i < PROFILE.length - 2 && v > PROFILE[i + 1][0]) i++;
  const slope = (a: number) => {
    const p = PROFILE[Math.max(0, a - 1)];
    const n = PROFILE[Math.min(PROFILE.length - 1, a + 1)];
    return (n[1] - p[1]) / (n[0] - p[0]);
  };
  const h = PROFILE[i + 1][0] - PROFILE[i][0];
  const t = Math.min(1, (v - PROFILE[i][0]) / h);
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * PROFILE[i][1] +
    (t3 - 2 * t2 + t) * h * slope(i) +
    (3 * t2 - 2 * t3) * PROFILE[i + 1][1] +
    (t3 - t2) * h * slope(i + 1)
  );
}

// Seen from slightly above, every level of the pot is an ellipse this flat.
const TILT = 0.27;
const NECK_Y = 90;
const BELLY = 104; // from the neck to the base

// A point on the outside of the pot: u runs across it from -1 to 1, len down
// from the lip.
function onPot(u: number, len: number): Pt {
  let w: number;
  let y: number;
  let r: number;
  if (len < 14) {
    const k = len / 14;
    w = 76 + 14 * k;
    y = LIP_Y + 7 * k * k;
    r = 20 + 4.5 * k;
  } else {
    const v = Math.min(1, (len - 14) / BELLY);
    w = Math.max(girth(v) + 1.5, 90 - (len - 14) * 1.3);
    y = NECK_Y + v * BELLY;
    r = w * TILT;
  }
  return [CAULDRON_CX + u * w, y + r * arch(u)];
}

function poly(pts: Pt[]): string {
  return 'M' + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L');
}

function oval(x: number, y: number, rx: number, ry: number): string {
  if (rx < 0.3) return '';
  const a = `${f1(rx)} ${f1(ry)} 0 1 0 `;
  return `M${f1(x - rx)} ${f1(y)}a${a}${f1(2 * rx)} 0a${a}${f1(-2 * rx)} 0Z`;
}

function noteShape(x: number, y: number, k: number, deg: number, flag: boolean) {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const p = (px: number, py: number) =>
    `${f1(x + (px * c - py * s) * k)} ${f1(y + (px * s + py * c) * k)}`;
  const tail = flag
    ? `C${p(6, -19)} ${p(13, -18)} ${p(11, -9)}C${p(11, -14)} ${p(8, -16)} ${p(6.6, -16)}`
    : `L${p(6.6, -25)}`;
  return (
    `M${p(-6, 1.6)}C${p(-6, -2.4)} ${p(1, -5)} ${p(5, -3.4)}L${p(5, -25)}${tail}` +
    `L${p(6.6, -1)}C${p(5, 3)} ${p(-5, 6)} ${p(-6, 1.6)}Z`
  );
}

function mix(a: string, b: string, k: number): string {
  const n = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const at = (i: number) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * k);
  return `rgb(${at(0)},${at(1)},${at(2)})`;
}

// ---- The parts that never move ---------------------------------------------

export const POT_BODY = (() => {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= 26; i++) {
    const w = girth(i / 26);
    const y = NECK_Y + (i / 26) * BELLY;
    left.push([CAULDRON_CX - w, y]);
    right.unshift([CAULDRON_CX + w, y]);
  }
  const w = girth(1);
  const foot = NECK_Y + BELLY;
  return (
    `${poly(left)}A${f1(w)} ${f1(w * TILT)} 0 0 0 ${f1(CAULDRON_CX + w)} ${foot}` +
    `L${poly(right).slice(1)}Z`
  );
})();

// The five staff lines engraved around the belly, bottom one first. `length`
// is the drawn length, for lighting a line from one end to the other.
const lineAt = (i: number) => 0.64 - i * 0.104;
export const POT_LINES = Array.from({ length: CAULDRON_LINES }, (_, i) => {
  const w = girth(lineAt(i)) - 0.5;
  const r = w * TILT;
  const y = f1(NECK_Y + lineAt(i) * BELLY);
  const h = ((w - r) / (w + r)) ** 2;
  return {
    d: `M${f1(CAULDRON_CX - w)} ${y}A${f1(w)} ${f1(r)} 0 0 0 ${f1(CAULDRON_CX + w)} ${y}`,
    // Half of Ramanujan's approximation of an ellipse's perimeter.
    length:
      (Math.PI / 2) * (w + r) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h))),
  };
});

// The treble clef sits on the second line from the bottom, left of centre.
export const POT_CLEF = (() => {
  const u = -0.44;
  const w = girth(lineAt(1));
  return {
    x: CAULDRON_CX + u * w - 14,
    y: NECK_Y + lineAt(1) * BELLY + w * TILT * arch(u),
    scale: 0.042,
  };
})();

// ---- One drawn frame -------------------------------------------------------

export interface CauldronFrame {
  pot: string; // transform of the pot and everything on it
  glow: number;
  underlight: number;
  lit: number[]; // how much of each line is lit, 0 to 1
  clef: number;
  flames: [string, string, string]; // outer, middle, core
  embers: string;
  brew: string; // colour
  surface: string;
  surfaceEdge: string;
  rings: string;
  bubbles: string;
  dome: string;
  domeShade: string;
  domeBubbles: string;
  domeShine: string;
  froth: string;
  pour: string;
  pourEdge: string;
  pourShine: string;
  puddle: string;
  drops: string;
  notes: string;
  steam: string;
  smoke: string;
}

export class CauldronSim {
  // Called after every event, for a view that only draws when told to.
  onEvent: ((e: CauldronEvent) => void) | null = null;

  private t = 0;
  private spare = 0;
  // Springs: the value, its velocity and where it is heading.
  private level = 0;
  private levelV = 0;
  private levelTo = 0;
  private dome = 0;
  private domeV = 0;
  private domeTo = 0;
  private slosh = 0;
  private sloshV = 0;
  private squash = 0;
  private squashV = 0;

  private heat = 0.35;
  private heatTo = 0.35;
  private wet = 0; // how doused the fire is
  private spoiled = 0; // fades after a miss, greying the brew
  private lines = 0;
  private lit = new Array<number>(CAULDRON_LINES).fill(0);
  private clef = 0;
  private puddle = 0;
  private pour: Pour | null = null;
  private falling: Falling[] = [];
  private drops: Drop[] = [];
  private notes: Floating[] = [];
  private steam: Puff[] = [];
  private smoke: Puff[] = [];
  private embers: Puff[] = [];
  private rings: { x: number; age: number }[] = [];

  // ---- Events --------------------------------------------------------------

  send(e: CauldronEvent) {
    switch (e.kind) {
      case 'note':
      case 'swell':
      case 'boil': {
        const x0 = e.x ?? CAULDRON_CX + rnd(-26, 26);
        const y0 = e.y ?? -110;
        const x1 = CAULDRON_CX + rnd(-22, 22);
        this.falling.push({ event: e, x0, y0, x1, x: x0, y: y0, v: 120, rot: 0 });
        break;
      }
      case 'beat':
        this.domeV += 130;
        this.squashV -= 0.5;
        this.spray(2, 90, 160);
        this.notes.push({
          x: CAULDRON_CX + rnd(-48, 48),
          y: 34,
          age: 0,
          life: 1.7,
          phase: rnd(0, 6),
          flag: Math.random() > 0.5,
        });
        break;
      case 'settle':
        this.falling = [];
        this.fill(e.level);
        if (this.pour) this.pour.draining = true;
        break;
      case 'miss': {
        // An empty pot has little to lose.
        const puffs = this.level > 0.05 ? 6 : 2;
        this.falling = [];
        this.fill(0);
        this.heat *= 0.4;
        this.spoiled = 1;
        this.squashV += 2.2;
        this.sloshV += 40;
        for (let i = 0; i < puffs; i++) {
          this.smoke.push({
            x: CAULDRON_CX + rnd(-34, 34),
            y: 80 + rnd(-8, 4),
            r: rnd(9, 17),
            vx: rnd(-9, 9),
            age: -i * 0.05,
            life: rnd(1, 1.6),
          });
        }
        break;
      }
    }
    this.onEvent?.(e);
  }

  private fill(level: number) {
    const n = Math.min(CAULDRON_LINES, level);
    const full = n === CAULDRON_LINES;
    this.levelTo = n / CAULDRON_LINES;
    this.lines = n;
    this.domeTo = full ? 6 : 0;
    this.heatTo = full ? 0.75 : 0.35 + n * 0.06;
  }

  private land(f: Falling) {
    const e = f.event;
    this.sloshV += this.sloshV > 0 ? 46 : -46;
    this.squashV += 0.7;
    this.rings.push({ x: f.x, age: 0 });
    for (let i = 0; i < 5; i++) {
      this.drops.push({
        x: f.x,
        y: this.surfaceY() - 4,
        vx: rnd(-62, 62),
        vy: -rnd(90, 160),
        r: rnd(1.8, 4),
      });
    }
    if (e.kind === 'note') this.fill(e.level);
    if (e.kind === 'swell') {
      this.fill(CAULDRON_LINES);
      this.domeTo = 5 + e.swell * 27;
      this.domeV += 50;
      this.heatTo = 0.75 + e.swell * 0.5;
    }
    if (e.kind === 'boil') {
      this.fill(CAULDRON_LINES);
      this.domeTo = 25;
      this.domeV = 330;
      this.squashV += 1.4;
      this.heatTo = 1.1;
      this.pour = {
        t: 0,
        top: 0,
        burst: false,
        draining: false,
        runners: RUNNERS.map(([u, w, v, delay, max]) => ({
          u,
          w,
          v: v * rnd(0.78, 0.9),
          delay,
          max,
          len: 0,
          next: 0,
        })),
      };
    }
  }

  private spray(n: number, lo: number, hi: number) {
    for (let i = 0; i < n; i++) {
      const u = rnd(-1, 1);
      this.drops.push({
        x: CAULDRON_CX + u * 46,
        y: 72 - this.dome * (1 - u * u),
        vx: u * 90 + rnd(-30, 30),
        vy: -rnd(lo, hi),
        r: rnd(2, 5),
      });
    }
  }

  private hiss(x: number, y: number) {
    this.steam.push({
      x: x + rnd(-9, 9),
      y,
      r: rnd(6, 13),
      vx: rnd(-14, 14),
      age: 0,
      life: rnd(0.7, 1.3),
    });
  }

  // ---- Time ----------------------------------------------------------------

  // Whether anything but the fire and the simmer is moving.
  get busy(): boolean {
    return (
      this.pour !== null ||
      this.puddle > 0 ||
      this.falling.length > 0 ||
      this.drops.length > 0 ||
      this.notes.length > 0 ||
      this.steam.length > 0 ||
      this.smoke.length > 0 ||
      this.rings.length > 0 ||
      Math.abs(this.levelTo - this.level) > 0.005 ||
      Math.abs(this.domeTo - this.dome) > 0.5
    );
  }

  advance(seconds: number) {
    this.spare = Math.min(this.spare + seconds, 0.1);
    while (this.spare >= STEP) {
      this.step(STEP);
      this.spare -= STEP;
    }
  }

  // Jump to where the last event ends up, with nothing left in the air: what
  // is shown instead of the animation when motion is to be reduced.
  skipAhead() {
    for (let i = 0; i < 90; i++) this.step(STEP);
    this.drops = [];
    this.notes = [];
    this.steam = [];
    this.smoke = [];
    this.embers = [];
    this.rings = [];
  }

  private surfaceY() {
    return LIP_Y + (1 - this.level) * FULL_DEPTH;
  }

  private step(dt: number) {
    this.t += dt;
    this.levelV += ((this.levelTo - this.level) * 80 - this.levelV * 12) * dt;
    this.level += this.levelV * dt;
    this.domeV += ((this.domeTo - this.dome) * 150 - this.domeV * 7) * dt;
    this.dome = Math.max(0, this.dome + this.domeV * dt);
    this.sloshV += (-this.slosh * 170 - this.sloshV * 4) * dt;
    this.slosh += this.sloshV * dt;
    this.squashV += (-this.squash * 420 - this.squashV * 13) * dt;
    // Capped, or several notes landing at once would flatten the pot.
    this.squash = Math.max(-0.1, Math.min(0.1, this.squash + this.squashV * dt));
    this.wet = Math.max(0, this.wet - dt * 0.5);
    const heatTo = this.heatTo * (1 - 0.75 * Math.min(1, this.wet));
    this.heat += (heatTo - this.heat) * Math.min(1, dt * 3.5);
    this.spoiled = Math.max(0, this.spoiled - dt * 1.2);
    this.lit = this.lit.map((k, i) =>
      clamp01(k + (i < this.lines ? 3.2 : -4) * dt)
    );
    this.clef = clamp01(
      this.clef + (this.lines === CAULDRON_LINES ? 2.5 : -4) * dt
    );

    // Notes on their way in. Landing one can change what the next one meets.
    const landed: Falling[] = [];
    this.falling = this.falling.filter((f) => {
      f.v += 1400 * dt;
      f.y += f.v * dt;
      const goal = this.surfaceY() - this.dome;
      const k = Math.min(1, (f.y - f.y0) / (goal - f.y0));
      f.x = f.x0 + (f.x1 - f.x0) * k;
      f.rot = (f.x1 - f.x0) * 0.4 * k;
      if (f.y < goal) return true;
      landed.push(f);
      return false;
    });
    landed.forEach((f) => this.land(f));

    this.drops = this.drops.filter((d) => {
      d.vy += 540 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const off = Math.abs(d.x - CAULDRON_CX);
      const backIn =
        !d.outside && d.vy > 0 && d.y > this.surfaceY() && d.y < 120 && off < 62;
      if (backIn) return false;
      if (d.y <= GROUND_Y + 3) return true;
      if (off < 46 && this.heat > 0.3 && Math.random() < 0.4) this.hiss(d.x, 228);
      return false;
    });

    const drift = (list: Puff[], rise: number) =>
      list.filter((p) => {
        p.age += dt;
        if (p.age > 0) {
          p.y -= rise * dt;
          p.x += p.vx * dt;
        }
        return p.age < p.life;
      });
    this.steam = drift(this.steam, 46);
    this.smoke = drift(this.smoke, 40);
    this.embers = drift(this.embers, 70);
    if (Math.random() < (this.heat - 0.6) * dt * 9) {
      this.embers.push({
        x: CAULDRON_CX + rnd(-52, 52),
        y: 214,
        r: rnd(1.2, 2.4),
        vx: rnd(-22, 22),
        age: 0,
        life: rnd(0.7, 1.4),
      });
    }
    this.notes = this.notes.filter((n) => {
      n.age += dt;
      n.y -= (74 - n.age * 22) * dt;
      return n.age < n.life;
    });
    this.rings = this.rings.filter((r) => {
      r.age += dt;
      return r.age < 0.9;
    });
    this.stepPour(dt);
  }

  private stepPour(dt: number) {
    const p = this.pour;
    if (!p) {
      this.puddle = Math.max(0, this.puddle - dt * 0.7);
      return;
    }
    p.t += dt;
    if (!p.burst && p.t > 0.16) {
      p.burst = true;
      this.spray(12, 120, 230);
      this.squashV -= 1.4;
    }
    for (const r of p.runners) {
      if (p.t < r.delay) continue;
      r.v *= 1 - 0.32 * dt;
      r.len = Math.min(r.max, r.len + r.v * dt);
      if (r.len <= POUR_END || p.draining) continue;
      // Run all the way down: it drips into the fire and spreads.
      this.puddle = Math.min(1, this.puddle + dt * 0.22);
      this.wet = Math.min(1.1, this.wet + dt * 0.55);
      r.next -= dt;
      if (r.next < 0) {
        r.next = rnd(0.16, 0.42);
        const [x, y] = onPot(r.u, r.len);
        this.drops.push({
          x,
          y: y - 3,
          vx: 0,
          vy: 20,
          r: rnd(2.6, 4.4),
          outside: true,
        });
        this.hiss(x, 226);
      }
    }
    if (p.draining) p.top += (60 + p.top * 1.6) * dt;
    if (p.top > POUR_END + 7) this.pour = null;
  }

  // ---- Drawing -------------------------------------------------------------

  frame(): CauldronFrame {
    const t = this.t;
    const level = Math.max(0, Math.min(1.05, this.level));
    const shake =
      this.pour && !this.pour.draining
        ? Math.sin(t * 30) * 0.15
        : this.dome > 30
          ? Math.sin(t * 30) * 0.12
          : 0;
    const cloud = (list: Puff[]) =>
      list
        .map((p) => {
          if (p.age <= 0) return '';
          const r = p.r * Math.sin(Math.PI * Math.pow(p.age / p.life, 0.6));
          return oval(p.x, p.y, r, r);
        })
        .join('');
    const wide = Math.sqrt(this.puddle);
    return {
      pot:
        `translate(${CAULDRON_CX} ${GROUND_Y}) ` +
        `scale(${(1 + this.squash * 0.5).toFixed(4)} ${(1 - this.squash).toFixed(4)}) ` +
        `rotate(${shake.toFixed(3)}) translate(${-CAULDRON_CX} ${-GROUND_Y})`,
      glow: Math.min(1, level * 0.55 + this.dome / 90),
      underlight: Math.min(0.95, this.heat * 0.62 * (1 + Math.sin(t * 9) * 0.07)),
      lit: this.lit.map((k) => k * k * (3 - 2 * k)),
      clef: this.clef,
      flames: [this.flames(1, 15), this.flames(0.7, 10), this.flames(0.4, 6)],
      embers: this.embers
        .map((p) => {
          const r = p.r * (1 - p.age / p.life);
          return oval(p.x, p.y, r, r);
        })
        .join(''),
      ...this.surfacePaths(level),
      ...this.domePaths(level),
      ...this.pourPaths(),
      puddle:
        wide > 0.03
          ? oval(120, 242, 104 * wide, 8.5 * wide) +
            oval(120 - 78 * wide, 245, 34 * wide, 4.5 * wide) +
            oval(120 + 84 * wide, 244, 30 * wide, 4 * wide)
          : '',
      drops: this.drops
        .map((d) => {
          // Stretched along its fall.
          const v = Math.min(0.5, Math.abs(d.vy) / 700);
          return oval(d.x, d.y, d.r * (1 - v * 0.5), d.r * (1 + v));
        })
        .join(''),
      notes:
        this.falling
          .map((f) => noteShape(f.x, f.y, 1.05, f.rot, false))
          .join('') +
        this.notes
          .map((n) => {
            const k = n.age / n.life;
            const sway = Math.sin(n.age * 3.4 + n.phase);
            const size = Math.min(1, k * 6) * Math.min(1, (1 - k) * 3.2);
            return noteShape(n.x + sway * 9, n.y, size, sway * 14, n.flag);
          })
          .join(''),
      steam: cloud(this.steam),
      smoke: cloud(this.smoke),
    };
  }

  private flames(k: number, width: number): string {
    const spread = 9 + 10 * Math.min(1, this.heat);
    const y = GROUND_Y - 2;
    return TONGUES.map(([at, tall, broad], i) => {
      const flicker =
        Math.sin(this.t * (7 + i * 0.9) + i * 2.1) * 0.17 +
        Math.sin(this.t * 13 + i * 4) * 0.09;
      const h = Math.max(3, 56 * tall * this.heat * k * (1 + flicker));
      const w = width * broad * (0.6 + 0.4 * Math.min(1, this.heat));
      const x = CAULDRON_CX + at * spread * (0.75 + k * 0.25);
      const tip = x - at * 2 + Math.sin(this.t * 5 + i * 1.3) * 4;
      return (
        `M${f1(x - w * 0.7)} ${y}C${f1(x - w * 1.5)} ${f1(y - h * 0.42)} ` +
        `${f1(tip - w * 0.1)} ${f1(y - h * 0.5)} ${f1(tip)} ${f1(y - h)}` +
        `C${f1(tip + w * 0.35)} ${f1(y - h * 0.62)} ` +
        `${f1(x + w * 1.6)} ${f1(y - h * 0.5)} ${f1(x + w * 0.7)} ${y}Z`
      );
    }).join('');
  }

  // The brew as seen through the mouth of the pot.
  private surfacePaths(level: number) {
    let brew =
      level < 0.5
        ? mix('#38564a', '#597459', level * 2)
        : mix('#597459', '#8c9f69', Math.min(1, level * 2 - 1));
    if (this.spoiled > 0) brew = mix('#666f58', '#4c554f', 1 - this.spoiled);
    const none = { brew, surface: '', surfaceEdge: '', rings: '', bubbles: '' };
    if (level <= 0.015) return none;

    const cy = this.surfaceY();
    const rx = 77 - (1 - level) * 9;
    const pts: Pt[] = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const ripple =
        Math.sin(a * 3 + this.t * 4) * (0.5 + Math.abs(this.slosh) * 0.12);
      pts.push([
        CAULDRON_CX + Math.cos(a) * rx,
        cy + Math.sin(a) * 20 + Math.cos(a) * this.slosh * 0.9 + ripple,
      ]);
    }
    let bubbles = '';
    for (let i = 0; i < 8; i++) {
      // Each bubble grows and pops, then turns up somewhere else.
      const cycle = this.t * (0.5 + this.heat * 0.7) + i * 0.381;
      const n = Math.floor(cycle);
      const f = cycle - n;
      if (f >= 0.92) continue;
      const hx = ((n * 37 + i * 53) % 97) / 97 - 0.5;
      const hy = ((n * 61 + i * 29) % 89) / 89 - 0.5;
      const r = (1.5 + this.heat * 4.2) * Math.sin(f * Math.PI * 0.6);
      bubbles += oval(CAULDRON_CX + hx * rx * 1.5, cy + hy * 20, r, r * 0.72);
    }
    return {
      brew,
      surface: poly(pts) + 'Z',
      surfaceEdge: poly(pts.map(([x, y]) => [x, y - 2.4])) + 'Z',
      rings: this.rings
        .map((r) => oval(r.x, cy, 6 + r.age * 74, 1.8 + r.age * 20))
        .join(''),
      bubbles,
    };
  }

  // Outline of the brew heaped above the lip, left to right.
  private heap(k: number, rx: number, base: number): Pt[] {
    const pts: Pt[] = [];
    for (let i = 0; i <= 44; i++) {
      const u = -Math.cos((i / 44) * Math.PI);
      const e = arch(u);
      const lump =
        0.13 * Math.sin(u * 5.2 + this.t * 3.1) +
        0.09 * Math.sin(u * 9 - this.t * 4.7) +
        0.02 * this.slosh * u;
      pts.push([
        CAULDRON_CX + u * rx,
        base - e * 18 * k - this.dome * k * Math.pow(e, 1.35) * (1 + lump),
      ]);
    }
    return pts;
  }

  private domePaths(level: number) {
    if (this.dome <= 1.2 || level <= 0.6) {
      return {
        dome: '',
        domeShade: '',
        domeBubbles: '',
        domeShine: '',
        froth: '',
      };
    }
    const front: Pt[] = [];
    const low: Pt[] = [];
    const shade = 20 - Math.min(9, this.dome * 0.22);
    for (let i = 0; i <= 30; i++) {
      const u = Math.cos((i / 30) * Math.PI);
      front.push([CAULDRON_CX + u * 76, LIP_Y + 20 * arch(u)]);
      low.push([CAULDRON_CX - u * 76, LIP_Y + shade * arch(u)]);
    }
    let domeBubbles = '';
    for (let i = 0; i < 7; i++) {
      // Bubbles climb the inside of the heap and burst at its skin.
      const cycle = this.t * (0.55 + (i % 3) * 0.16) + i * 0.29;
      const n = Math.floor(cycle);
      const f = cycle - n;
      if (f > 0.94) continue;
      const u = (((n * 41 + i * 59) % 83) / 83 - 0.5) * 1.35;
      const e = arch(u);
      const y0 = LIP_Y + 12 * e;
      const y1 = LIP_Y - 16 * e - this.dome * Math.pow(e, 1.35) * 0.92;
      const r = Math.min(6.5, 1.5 + this.dome * 0.11) * (0.45 + 0.55 * f);
      domeBubbles += oval(CAULDRON_CX + u * 72, y0 + (y1 - y0) * f, r, r);
    }
    let froth = '';
    const thick = Math.min(1, this.dome / 26);
    for (let i = 0; i < 19; i++) {
      const u = -Math.cos(((i + 0.5) / 19) * Math.PI);
      const [x, y] = onPot(u, 1 + (i % 3) * 2);
      const pulse = 1 + 0.16 * Math.sin(this.t * 6 + i * 1.7);
      const r = thick * (2.6 + ((i * 7) % 5) * 0.8) * pulse;
      froth += oval(x, y, r, r * 0.9);
    }
    return {
      dome: poly(this.heap(1, 76, LIP_Y).concat(front)) + 'Z',
      domeShade: poly(low.concat(front)) + 'Z',
      domeBubbles,
      domeShine: this.dome > 9 ? poly(this.heap(0.82, 66, 84).slice(9, 17)) : '',
      froth,
    };
  }

  // The spill: a sheet hanging from the lip, and the runners below it.
  private pourPaths() {
    const p = this.pour;
    if (!p) return { pour: '', pourEdge: '', pourShine: '' };
    const sheet = Math.min(15, p.t * 46);
    const parts: Pt[][] = [];
    if (p.top < sheet + 4) {
      const top: Pt[] = [];
      const bottom: Pt[] = [];
      for (let i = 0; i <= 60; i++) {
        const u = -Math.cos((i / 60) * Math.PI);
        const hem = 2.6 * Math.sin(u * 11 + 1) + 1.4 * Math.sin(u * 23);
        top.unshift(onPot(u, p.top));
        bottom.push(onPot(u, Math.max(0, p.top, sheet + hem)));
      }
      parts.push(bottom.concat(top));
    }
    let pourShine = '';
    for (const r of p.runners) {
      const start = Math.max(p.top, Math.min(9, sheet));
      const length = r.len - start;
      if (r.len < sheet + 3 || length < 5) continue;
      const left: Pt[] = [];
      const right: Pt[] = [];
      const cap = r.w * 92; // how much of the end is rounded off
      const round = (d: number) =>
        d < cap ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - d / cap, 2))) : 1;
      for (let i = 0; i <= 26; i++) {
        const k = i / 26;
        const d = length * k;
        // A thin neck and a heavy head, flared where it leaves the sheet.
        let half = 0.6 + 0.4 * Math.pow(k, 3);
        if (p.draining) half *= round(d);
        else half += 0.9 * Math.exp(-d / 7);
        half *= round(length - d);
        const at = Math.min(POUR_END, start + d);
        left.push(onPot(Math.max(-1, r.u - r.w * half), at));
        right.unshift(onPot(Math.min(1, r.u + r.w * half), at));
      }
      parts.push(left.concat(right));
      if (r.w > 0.09 && length > 34) {
        const shine: Pt[] = [];
        for (let i = 0; i <= 6; i++) {
          shine.push(onPot(r.u - r.w * 0.38, start + length * (0.5 + 0.055 * i)));
        }
        pourShine += poly(shine);
      }
    }
    return {
      pour: parts.map((q) => poly(q) + 'Z').join(''),
      pourEdge: parts
        .map((q) => poly(q.map(([x, y]): Pt => [x + 1.4, y + 2.6])) + 'Z')
        .join(''),
      pourShine,
    };
  }
}
