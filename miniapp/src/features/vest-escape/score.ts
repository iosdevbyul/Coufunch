import { Storage, User } from "@apps-in-toss/web-framework";
import { limit } from "./engine";

// Store only the shortest completed run in milliseconds, per map and Toss user.
export function scoreStore(mapId: string) {
  let owner: string | undefined;
  async function key() {
    const user = await User.getAnonymousKey();
    if (user?.type !== "HASH" || !user.hash || (owner && owner !== user.hash))
      throw new Error("계정 확인 실패");
    owner = user.hash;
    return "coufunch.vest-escape.v1." + mapId + "." + owner;
  }
  async function read() {
    const raw = await Storage.getItem(await key());
    if (raw === null) return null;
    if (!/^[1-9]\d*$/.test(raw) || Number(raw) > limit * 1000)
      throw new Error("기록 확인 실패");
    return Number(raw);
  }
  return {
    read,
    async finish(ms: number) {
      const best = await read();
      if (best !== null && best <= ms) return best;
      await Storage.setItem(await key(), String(ms));
      return ms;
    },
  };
}
