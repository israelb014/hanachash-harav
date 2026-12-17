// Snake body as a path: the head leaves points every STEP units; segment i sits i*SPACING behind the head.
export const STEP = 0.1;
export const SPACING = 0.92;
export const HEAD_R = 0.62;
export const SEG_R = 0.53;
const CAP = 4096;

export class Snake {
  x = 0;
  z = 0;
  heading = 0; // radians; direction = (sin, cos) in the x/z plane
  /** segments the snake should have (integer, grows when eating) */
  length: number;
  /** drawn length (float), eases toward `length` */
  shown: number;
  private px = new Float32Array(CAP);
  private pz = new Float32Array(CAP);
  private head = 0; // index of newest path point
  private count = 0;
  private sinceLast = 0; // distance travelled since the newest point

  constructor(x: number, z: number, heading: number, length: number) {
    this.x = x; this.z = z; this.heading = heading;
    this.length = length; this.shown = length;
    // a straight trail behind the start position
    const n = Math.ceil(((length + 4) * SPACING) / STEP) + 2;
    const dx = Math.sin(heading), dz = Math.cos(heading);
    for (let i = n - 1; i >= 0; i--) this.push(x - dx * i * STEP, z - dz * i * STEP);
  }

  private push(x: number, z: number): void {
    this.head = (this.head + 1) % CAP;
    this.px[this.head] = x; this.pz[this.head] = z;
    if (this.count < CAP) this.count++;
  }

  get dirX(): number { return Math.sin(this.heading); }
  get dirZ(): number { return Math.cos(this.heading); }

  /** turn: +1 = full left, -1 = full right (relative to heading). */
  update(dt: number, speed: number, turn: number, turnRate: number): void {
    this.heading += turn * turnRate * dt;
    let d = speed * dt;
    // advance in small sub-steps so the trail follows curves smoothly
    while (d > 0) {
      const s = Math.min(d, STEP - this.sinceLast);
      this.x += this.dirX * s; this.z += this.dirZ * s;
      this.sinceLast += s; d -= s;
      if (this.sinceLast >= STEP - 1e-6) { this.push(this.x, this.z); this.sinceLast = 0; }
    }
    this.shown += (this.length - this.shown) * Math.min(1, dt * 4);
    if (Math.abs(this.length - this.shown) < 0.01) this.shown = this.length;
  }

  /** Point on the trail `dist` units behind the head. */
  pointBehind(dist: number, out: { x: number; z: number }): void {
    if (dist <= this.sinceLast) {
      const t = this.sinceLast > 0 ? dist / this.sinceLast : 0;
      out.x = this.x + (this.px[this.head] - this.x) * t;
      out.z = this.z + (this.pz[this.head] - this.z) * t;
      return;
    }
    const k = (dist - this.sinceLast) / STEP;
    let i = Math.floor(k);
    const f = k - i;
    if (i >= this.count - 1) { i = this.count - 2; }
    const a = (this.head - i + CAP * 2) % CAP;
    const b = (a - 1 + CAP) % CAP;
    out.x = this.px[a] + (this.px[b] - this.px[a]) * f;
    out.z = this.pz[a] + (this.pz[b] - this.pz[a]) * f;
  }

  /** Body segment centers (segment 0 = first one behind the head). */
  segments(out: Float32Array, n = Math.ceil(this.shown)): number {
    const p = { x: 0, z: 0 };
    for (let i = 0; i < n; i++) {
      this.pointBehind((i + 1) * SPACING, p);
      out[i * 2] = p.x; out[i * 2 + 1] = p.z;
    }
    return n;
  }

  /** Does the head touch its own body? Skips the first few segments (they always touch). */
  hitsSelf(): boolean {
    const p = { x: 0, z: 0 };
    const n = Math.floor(this.shown);
    const lim = (HEAD_R + SEG_R) * 0.72;
    for (let i = 3; i < n; i++) {
      this.pointBehind((i + 1) * SPACING, p);
      const dx = p.x - this.x, dz = p.z - this.z;
      if (dx * dx + dz * dz < lim * lim) return true;
    }
    return false;
  }

  /** Distance from (x,z) to the nearest body segment center (including the head). */
  nearest(x: number, z: number, maxSeg = Math.ceil(this.shown)): number {
    let best = Math.hypot(x - this.x, z - this.z);
    const p = { x: 0, z: 0 };
    for (let i = 0; i < maxSeg; i++) {
      this.pointBehind((i + 1) * SPACING, p);
      best = Math.min(best, Math.hypot(x - p.x, z - p.z));
    }
    return best;
  }
}
