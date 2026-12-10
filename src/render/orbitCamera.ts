import { Mat4, mat4LookAt, mat4Mul, mat4PerspectiveZeroToOne } from '../math/mat';
import { Vec3, vec3 } from '../math/vec3';

/**
 * Right-handed Z-up spherical orbit camera.
 */
export class OrbitCamera {
  public yaw = -0.65; // rad around Z
  public pitch = 0.28; // rad above horizontal
  public distance = 45.0;
  public targetOffset = vec3(0, 0, 1.5);
  public followTarget = vec3(0, 0, 0);

  private isDragging = false;
  private isPanning = false;
  private lastX = 0;
  private lastY = 0;

  constructor(private canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  public setFrameForVessel(length: number): void {
    this.distance = Math.max(14, length * 1.45);
    this.yaw = -0.68;
    this.pitch = 0.26;
    this.targetOffset = vec3(0, 0, length * 0.05);
  }

  public getEye(): Vec3 {
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const tx = this.followTarget.x + this.targetOffset.x;
    const ty = this.followTarget.y + this.targetOffset.y;
    const tz = this.followTarget.z + this.targetOffset.z;
    return vec3(
      tx + this.distance * cp * cy,
      ty + this.distance * cp * sy,
      tz + this.distance * sp,
    );
  }

  public getViewProj(aspect: number): { viewProj: Mat4; eye: Vec3 } {
    const eye = this.getEye();
    const target = vec3(
      this.followTarget.x + this.targetOffset.x,
      this.followTarget.y + this.targetOffset.y,
      this.followTarget.z + this.targetOffset.z,
    );
    const view = mat4LookAt(eye, target, vec3(0, 0, 1));
    const proj = mat4PerspectiveZeroToOne((48 * Math.PI) / 180, aspect, 0.2, 800.0);
    return { viewProj: mat4Mul(proj, view), eye };
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.isDragging = true;
    this.isPanning = e.button === 2 || e.shiftKey;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.canvas.setPointerCapture(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;

    if (this.isPanning) {
      const scale = this.distance * 0.0014;
      const sy = Math.sin(this.yaw);
      const cy = Math.cos(this.yaw);
      // Right vector in XY plane perpendicular to view direction
      this.targetOffset.x += sy * dx * scale;
      this.targetOffset.y -= cy * dx * scale;
      this.targetOffset.z += dy * scale;
    } else {
      this.yaw -= dx * 0.0065;
      this.pitch = Math.max(-1.25, Math.min(1.45, this.pitch + dy * 0.0065));
    }
  };

  private onPointerUp = (): void => {
    this.isDragging = false;
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0011);
    this.distance = Math.max(4.0, Math.min(220.0, this.distance * factor));
  };
}
