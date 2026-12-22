import { TILT_LIMIT } from '../data/numbers.ts';
import type { Power } from '../data/powers.ts';
import { sticker, stickerIds, type Special, type Sticker, type StickerId } from '../data/stickers.ts';
import { thing, type Kind } from '../data/things.ts';
import { canFly, minds, type Lump } from '../physics/glue.ts';
import { tiltDegrees } from '../physics/tilt.ts';
import type { GameEvent } from '../world/events.ts';
import { findBody, isHere, type Body, type World } from '../world/world.ts';

// Looks for stickers. It only watches the game and never changes it.
// Things that jump off because the island is full say `jumpedOff`, so they never count here.

/** Something worth a sticker, and who should be in the photo. */
export interface Moment {
  id: StickerId;
  at: number;
  bodies: Body[];
  x: number; y: number; z: number; // where it was, if they are gone
  wide: number;
}
type Scene = Pick<Moment, 'bodies'> & Partial<Moment>;

const isLike = (kind: Kind | null, wanted: Sticker['who']): boolean =>
  !wanted || (kind !== null && (wanted === 'animal' ? thing(kind).legs : kind === wanted));
const wearsAll = (wears: { has(p: Power): boolean }, wanted: Power[] = []): boolean => wanted.every((p) => wears.has(p));

export class Watcher {
  private world: World | null = null;
  private seen = 0;
  private last = 0;
  private was = new Set<StickerId>(); // true a moment ago
  private who = new Map<StickerId, Set<number>>(); // and for whom
  private found = new Map<StickerId, GameEvent[]>();
  private burnt = 0;
  private turned = new Map<Lump, number>();
  private carried = new Map<Lump, number>();

  /** Everything that happened since the last look. */
  look(world: World): Moment[] {
    if (world !== this.world) {
      this.world = world;
      this.seen = this.burnt = 0;
      this.last = world.time;
      this.was.clear(); this.who.clear(); this.found.clear(); this.turned.clear(); this.carried.clear();
    }
    const passed = world.time - this.last;
    this.last = world.time;
    this.watchLumps(world, passed);
    const news = world.events.filter((e) => e.n > this.seen);
    this.seen = world.said;
    for (const e of news) if (e.name === 'burntOut' && e.kind === 'tree') this.burnt++;

    const out: Moment[] = [];
    for (const id of stickerIds) {
      const s = sticker(id);
      const scene = s.on ? this.happened(world, id, s, news) : s.thing ? this.isNow(world, id, s) : this.special[s.special!](world, news);
      if (!scene) { this.was.delete(id); continue; }
      if (!s.on && !s.thing && this.was.has(id)) continue; // still the same moment
      this.was.add(id);
      const [b] = scene.bodies;
      out.push({ id, at: world.time, x: b?.x ?? 0, y: b?.y ?? 0, z: b?.z ?? 0, ...scene, wide: s.wide ?? 0 });
    }
    return out;
  }

  /** Counts once for each thing that is like this, not for as long as it lasts. */
  private isNow(world: World, id: StickerId, s: Sticker): Scene | null {
    const bodies = world.bodies.filter((b) => isHere(b) && isLike(b.kind, s.thing) && wearsAll(b.powers, s.powers));
    const before = this.who.get(id), fresh = bodies.filter((b) => !before?.has(b.id));
    if (bodies.length < (s.many ?? 1)) { this.who.delete(id); return null; }
    this.who.set(id, new Set(bodies.map((b) => b.id)));
    if (!fresh.length) return null;
    return { bodies: [...fresh, ...bodies.filter((b) => !fresh.includes(b))].slice(0, s.many ?? 1) };
  }

  private happened(world: World, id: StickerId, s: Sticker, news: GameEvent[]): Scene | null {
    const fits = news.filter((e) => e.name === s.on && isLike(e.kind, s.who) && isLike(e.fromKind, s.by)
      && wearsAll(new Set(e.wore), s.wore) && wearsAll(new Set(e.fromWore), s.byWore)
      && (!s.how || e.how === s.how) && e.count >= (s.parts ?? 0));
    if (!fits.length) return null;
    const kept = [...(this.found.get(id) ?? []), ...fits].filter((e) => e.at > world.time - (s.within ?? 0.001));
    this.found.set(id, kept);
    const last = fits.at(-1)!;
    const all = s.count ? kept.filter((e) => !s.same || e.from === last.from) : [last];
    if (all.length < (s.count ?? 1)) return null;
    this.found.delete(id);
    const bodies = all.flatMap((e) => [findBody(world, e.who), s.count ? undefined : findBody(world, e.from)]).filter((b) => b !== undefined);
    return { bodies, x: last.x, y: last.y, z: last.z };
  }

  /** How far each lump has turned, and how long a cow has carried a house. */
  private watchLumps(world: World, passed: number): void {
    for (const l of [...this.turned.keys()]) if (!world.lumps.includes(l)) { this.turned.delete(l); this.carried.delete(l); }
    for (const l of world.lumps) {
      this.turned.set(l, (this.turned.get(l) ?? 0) + l.wy * passed);
      const cow = minds(l).find((b) => b.kind === 'cow');
      const walks = cow && l.parts.some((b) => b.kind === 'house' && b.y > cow.y + 0.8) && Math.hypot(l.vx, l.vz) > 0.25;
      this.carried.set(l, walks ? (this.carried.get(l) ?? 0) + passed : 0);
    }
  }

  private lump = (world: World, fits: (l: Lump) => boolean): Scene | null => {
    const l = world.lumps.find((o) => o.y > -2 && fits(o));
    return l ? { bodies: [...l.parts] } : null;
  };

  private special: Record<Special, (world: World, news: GameEvent[]) => Scene | null> = {
    powerMad: (world) => {
      const b = world.bodies.find((o) => isHere(o) && o.powers.size >= 5);
      return b ? { bodies: [b] } : null;
    },
    spicyDinner: (world, news) => {
      for (const e of news) {
        const eater = e.name === 'ate' && e.wore.includes('fire') && !e.fromWore.includes('fire') ? findBody(world, e.from) : undefined;
        if (eater?.powers.has('fire') && thing(eater.kind).legs) return { bodies: [eater] };
      }
      return null;
    },
    bigTilt: (world) => (tiltDegrees(world) >= TILT_LIMIT - 2 ? { bodies: [], y: 1 } : null),
    nothingLeft: (world) => (world.time > 2 && !world.hand && !world.bodies.some((b) => isHere(b) && !b.sky) ? { bodies: [], y: 0 } : null),
    bounceChampion: (world) => {
      const b = world.bodies.find((o) => isHere(o) && o.bounces >= 8);
      return b ? { bodies: [b] } : null;
    },
    bullseye: (world, news) => {
      for (const e of news) {
        if (e.name !== 'smashed' || e.kind !== 'house' || e.fromKind !== 'cow') continue;
        const cow = findBody(world, e.from);
        if (cow?.thrown && world.time - cow.thrown.at < 4) return { bodies: [cow], x: e.x, y: e.y, z: e.z };
      }
      return null;
    },
    foodChain: (world, news) => {
      for (const e of news) {
        if (e.name !== 'ate' || !world.events.some((o) => o.name === 'ate' && o.from === e.who && e.at - o.at <= 10)) continue;
        const eater = findBody(world, e.from);
        return { bodies: eater ? [eater] : [], x: e.x, y: e.y, z: e.z };
      }
      return null;
    },
    noMoreForest: (world, news) => {
      const last = news.find((e) => e.name === 'burntOut' && e.kind === 'tree');
      return last && this.burnt >= 3 && !world.bodies.some((b) => b.kind === 'tree' && isHere(b)) ? { bodies: [], y: 0 } : null;
    },
    homeRun: (world, news) => {
      for (const e of news) {
        const b = e.name === 'slipped' ? findBody(world, e.who) : undefined;
        if (!b?.thrown || world.time - b.thrown.at > 5) continue;
        const { x, z } = b.thrown;
        if (Math.hypot(x, z) > 3 && x * b.x + z * b.z < 0) return { bodies: [b] };
      }
      return null;
    },
    chickenSnake: (world) => this.lump(world, (l) => l.parts.filter((b) => b.kind === 'chicken').length >= 5),
    roundAndRound: (world) => this.lump(world, (l) =>
      l.parts.some((b) => b.kind === 'cow') && l.parts.some((b) => b.kind === 'wolf') && Math.abs(this.turned.get(l) ?? 0) >= Math.PI * 6),
    mobileHome: (world) => this.lump(world, (l) => (this.carried.get(l) ?? 0) > 1),
    flyingParty: (world) => this.lump(world, (l) => l.parts.length >= 4 && l.offGround > 1 && canFly(l)),
    sharedPain: (world) => this.lump(world, (l) => l.parts.length >= 3 && l.parts.every((b) => b.powers.has('fire'))),
  };
}
