// Keyboard and mouse, read once per frame into a plain object the game steps with.
// The canvas converts mouse pixels to world coordinates through the camera it is given.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.pressed = new Set(); // keys pressed since the last frame was read
    this.camera = { x: 0, y: 0, scale: 1 };
    this.onKey = null; // game hooks single-press actions here
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (this.onKey) this.onKey(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      this.mouse.clicked = true;
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      e.preventDefault();
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  setCamera(x, y, scale) {
    this.camera = { x, y, scale };
  }

  // World position under the mouse cursor.
  aimWorld() {
    return {
      x: this.camera.x + this.mouse.x / this.camera.scale,
      y: this.camera.y + this.mouse.y / this.camera.scale,
    };
  }

  frame() {
    const k = this.keys;
    const aim = this.aimWorld();
    const state = {
      left: k.has('KeyA') || k.has('ArrowLeft'),
      right: k.has('KeyD') || k.has('ArrowRight'),
      up: k.has('KeyW') || k.has('ArrowUp'),
      down: k.has('KeyS') || k.has('ArrowDown'),
      action: this.mouse.down || this.mouse.clicked || k.has('Space'),
      clicked: this.mouse.clicked,
      aimX: aim.x,
      aimY: aim.y,
    };
    this.mouse.clicked = false;
    this.pressed.clear();
    return state;
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }
}
