// Skin previews: a small separate renderer that draws a coiled snake on a floating grass island.
import * as THREE from 'three';
import type { SkinDef } from '../core/skins';
import { MB, rough } from '../game/mb';
import { grassTuft } from '../game/models';
import { coilPose, SnakeView } from '../game/snakeView';

export class SkinPreview {
  readonly canvas = document.createElement('canvas');
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 26 / 34, 0.1, 100);
  private snake: SnakeView;
  private island: THREE.Group;
  private pose = coilPose(26);
  private t = 0;

  constructor(skin: SkinDef) {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x4a3020, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.6);
    d.position.set(3, 6, 5);
    this.scene.add(d);
    const isl = new MB();
    isl.add(rough(new THREE.CylinderGeometry(3.2, 3.2, 0.5, 9), 0.05, 3), 0x7cc042, { y: -0.25 }, 0.12);
    isl.add(rough(new THREE.CylinderGeometry(3.15, 1.2, 2.4, 9), 0.12, 4), 0x7a4e2c, { y: -1.7 }, 0.15);
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; isl.merge(grassTuft(i, 0x5ea83e), { x: Math.sin(a) * 2.7, z: Math.cos(a) * 2.7, s: 0.9 }); }
    this.island = isl.build();
    this.scene.add(this.island);
    this.snake = new SnakeView(skin);
    this.scene.add(this.snake.group);
    this.camera.position.set(0, 4.2, 10.5);
    this.camera.lookAt(0, 0.9, 0);
    this.pose = coilPose(26);
  }

  setSkin(s: SkinDef): void { this.snake.setSkin(s); }

  private draw(withIsland: boolean, w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.island.visible = withIsland;
    const p = this.pose;
    this.snake.setPose(p.pts, 26, p.head[0], p.head[1], p.head[2], p.dir[0], p.dir[1], p.dir[2], this.t, false);
    this.renderer.render(this.scene, this.camera);
  }

  /** Still picture of a skin (for the shop cards). */
  thumbnail(s: SkinDef): string {
    this.setSkin(s);
    this.snake.group.rotation.y = -0.5;
    this.camera.position.set(0, 3.3, 7.6); this.camera.lookAt(0, 0.9, 0);
    this.draw(false, 280, 240);
    return this.canvas.toDataURL('image/png');
  }

  /** Live rotating preview. */
  live(dt: number, w: number, h: number): void {
    this.t += dt;
    this.snake.group.rotation.y = Math.sin(this.t * 0.6) * 0.7 - 0.2;
    this.island.rotation.y = this.snake.group.rotation.y;
    this.snake.group.position.y = this.island.position.y = Math.sin(this.t * 1.4) * 0.12;
    this.camera.position.set(0, 4.4, 11.5); this.camera.lookAt(0, 0.6, 0);
    this.draw(true, w, h);
  }

  dispose(): void { this.snake.dispose(); this.renderer.dispose(); }
}
