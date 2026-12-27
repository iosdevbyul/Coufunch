import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import Mission from "../src/features/vest-escape/Mission";
import { draw } from "../src/features/vest-escape/art";
vi.mock("../src/features/vest-escape/art", () => ({ draw: vi.fn() }));
vi.mock("../src/features/vest-escape/score", () => ({
  scoreStore: () => ({ read: async () => 14300 }),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
async function mount() {
  let frame: FrameRequestCallback;
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frame = fn;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    {} as CanvasRenderingContext2D,
  );
  const back: { current: (() => void) | undefined } = { current: undefined };
  const exit = vi.fn();
  render(<Mission exit={exit} back={back} />);
  await screen.findByText("최고 기록 14.30초");
  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  click("게임 시작");
  return {
    click,
    exit,
    back: () => act(() => back.current?.()),
    tick: (ms: number) => act(() => frame(performance.now() + ms)),
  };
}
test("a hidden document pauses a run and releases held input before resuming", async () => {
  const game = await mount();
  fireEvent.keyDown(window, { key: "ArrowUp" });
  game.tick(350);
  const current = () =>
    vi.mocked(draw).mock.calls[vi.mocked(draw).mock.calls.length - 1][1];
  const y = current().player.y;
  expect(y).toBeLessThan(260);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(screen.getByRole("dialog", { name: "일시정지" })).toBeTruthy();
  game.tick(80000);
  expect(current().elapsed).toBeLessThan(1);
  hidden.mockRestore();
  game.click("이어하기");
  game.tick(200);
  expect(current().player.y).toBe(y);
  expect(current().phase).toBe("running");
});
test("the back action pauses first, then leaves the game from the pause screen", async () => {
  const game = await mount();
  game.back();
  expect(game.exit).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "이어하기" })).toBeTruthy();
  game.back();
  expect(game.exit).toHaveBeenCalledOnce();
});
