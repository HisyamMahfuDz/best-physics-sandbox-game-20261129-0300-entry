// TUMBLEWORKS — keyboard + mouse input, one job.
// Exposes pressed edges (consumed once per frame), held keys and mouse.
export class Input {
  constructor(canvasW, canvasH) {
    this.canvasW = canvasW;
    this.canvasH = canvasH;
    this.held = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0, rightDown: false };
    this.onKeyDown = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!this.held.has(k)) this.pressed.add(k);
      this.held.add(k);
    };
    this.onKeyUp = (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.held.delete(k);
    };
    this.onMouseMove = (e) => {
      const r = e.target.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (this.canvasW / r.width);
      this.mouse.y = (e.clientY - r.top) * (this.canvasH / r.height);
    };
    this.onMouseDown = (e) => {
      this.onMouseMove(e);
      if (e.button === 2) {
        this.mouse.rightDown = true;
        return;
      }
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.mouse.clickX = this.mouse.x;
      this.mouse.clickY = this.mouse.y;
    };
    this.onMouseUp = (e) => {
      if (e.button === 2) this.mouse.rightDown = false;
      else this.mouse.down = false;
    };
    this.onContextMenu = (e) => e.preventDefault();
    this.attach();
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    const c = document.getElementById('game');
    if (c) {
      c.addEventListener('mousemove', this.onMouseMove);
      c.addEventListener('mousedown', this.onMouseDown);
      c.addEventListener('mouseup', this.onMouseUp);
      c.addEventListener('contextmenu', this.onContextMenu);
    }
  }

  isHeld(...keys) {
    return keys.some((k) => this.held.has(k));
  }

  wasPressed(...keys) {
    return keys.some((k) => this.pressed.has(k));
  }

  consumeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c ? { x: this.mouse.clickX, y: this.mouse.clickY } : null;
  }

  // Call at the end of each frame: edges live exactly one frame.
  endFrame() {
    this.pressed.clear();
  }
}
