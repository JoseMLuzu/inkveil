import { C } from "./config";
export class FixedClock {
  accumulator = 0;
  get alpha() {
    return Math.min(1, this.accumulator / C.step);
  }
  advance(elapsed: number, step: () => void) {
    this.accumulator += Math.max(0, Math.min(elapsed, 0.1));
    let count = 0;
    while (this.accumulator + 1e-10 >= C.step && count < 6) {
      step();
      this.accumulator = Math.max(0, this.accumulator - C.step);
      count++;
    }
    return count;
  }
}
