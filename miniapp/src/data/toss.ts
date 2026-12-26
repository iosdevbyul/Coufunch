import { Storage, User } from "@apps-in-toss/web-framework";
import { IdentityError } from "./schema";
import { repository } from "./repository";

export function tossRepository() {
  let owner: string | undefined;
  async function key() {
    const unavailable = () =>
      new IdentityError(
        "사용자를 확인할 수 없어요. 미니앱을 다시 열어 주세요.",
      );
    let user;
    try {
      user = await User.getAnonymousKey();
    } catch {
      throw unavailable();
    }
    if (user?.type !== "HASH" || !user.hash || (owner && owner !== user.hash))
      throw unavailable();
    owner = user.hash;
    return "coufunch.payroll." + owner;
  }
  return repository({
    async read() {
      return Storage.getItem(await key());
    },
    async write(value) {
      await Storage.setItem(await key(), value);
    },
  });
}
