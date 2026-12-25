// Touch + keyboard input. All positions are in virtual units (see main.ts).
export interface Btn { id: 'jump' | 'lantern' | 'bark'; x: number; y: number; r: number }

export class Input {
  axis = 0;
  jump = false; lantern = false; bark = false; any = false; // edge-triggered, cleared each frame
  stick: { id: number; ox: number; oy: number; x: number; y: number } | null = null;
  held = new Set<string>();
  /** Show key names on the buttons: true with a mouse or keyboard, false once the screen is touched. */
  showKeys = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  private keys = new Set<string>();
  private toVirtual: (cx: number, cy: number) => [number, number] = (x, y) => [x, y];
  viewW = 640; viewH = 360;

  buttons(): Btn[] {
    const W = this.viewW, H = this.viewH;
    return [
      { id: 'jump', x: W - 62, y: H - 60, r: 30 },
      { id: 'lantern', x: W - 134, y: H - 42, r: 23 },
      { id: 'bark', x: W - 70, y: H - 132, r: 23 },
    ];
  }

  attach(el: HTMLElement, toVirtual: (cx: number, cy: number) => [number, number]) {
    this.toVirtual = toVirtual;
    const touchBtn = new Map<number, string>();
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.any = true;
      if (e.pointerType === 'touch') this.showKeys = false;
      const [x, y] = this.toVirtual(e.clientX, e.clientY);
      for (const b of this.buttons()) {
        if (Math.hypot(x - b.x, y - b.y) < b.r + 10) {
          this[b.id] = true; this.held.add(b.id); touchBtn.set(e.pointerId, b.id); return;
        }
      }
      if (x < this.viewW * 0.55 && !this.stick) this.stick = { id: e.pointerId, ox: x, oy: y, x, y };
    });
    el.addEventListener('pointermove', e => {
      if (this.stick && e.pointerId === this.stick.id) {
        [this.stick.x, this.stick.y] = this.toVirtual(e.clientX, e.clientY);
      }
    });
    const up = (e: PointerEvent) => {
      if (this.stick && e.pointerId === this.stick.id) this.stick = null;
      const b = touchBtn.get(e.pointerId);
      if (b) { this.held.delete(b); touchBtn.delete(e.pointerId); }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', e => e.preventDefault());

    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code); this.any = true; this.showKeys = true;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') this.jump = true;
      if (e.code === 'KeyE' || e.code === 'KeyL') this.lantern = true;
      if (e.code === 'KeyF' || e.code === 'KeyB') this.bark = true;
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.held.clear(); this.stick = null; touchBtn.clear(); });
  }

  /** Call once per frame before the game update. */
  poll() {
    let a = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) a -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) a += 1;
    if (this.stick) {
      const dx = this.stick.x - this.stick.ox;
      if (Math.abs(dx) > 6) a = Math.max(-1, Math.min(1, dx / 34));
    }
    this.axis = a;
  }
  endFrame() { this.jump = this.lantern = this.bark = this.any = false; }
}
