import type * as THREE from "three";

/**
 * A part that only some scenes need. The stage builds it in a quiet moment; a scene that
 * comes sooner has it built on the spot.
 */
export class Prop<T extends { root: THREE.Object3D }> {
  private made: T | null = null;

  constructor(
    private build: () => T,
    private place: (root: THREE.Object3D) => void,
  ) {}

  make() {
    if (!this.made) {
      this.made = this.build();
      this.place(this.made.root);
    }
    return this.made;
  }

  /** Shows the part while a scene wants it, and hides it for the rest. */
  use(wanted: boolean, show: (made: T) => void) {
    if (wanted) show(this.make());
    if (this.made) this.made.root.visible = wanted;
  }
}
