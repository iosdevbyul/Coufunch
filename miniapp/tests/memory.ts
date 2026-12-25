import type { Store } from "../src/data/repository";
export class MemoryStore implements Store {
  constructor(public raw: string | null = null) {}
  async read() {
    return this.raw;
  }
  async write(value: string) {
    this.raw = value;
  }
}
