import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TDSMobileAITProvider } from "@toss/tds-mobile-ait";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "../src/app/App";
import { MemoryStore } from "./memory";
import { repository } from "../src/data/repository";

beforeEach(() => {
  vi.stubGlobal("__appsInTossConstants", {
    safeAreaInsets: { top: 0, bottom: 0, left: 0, right: 0 },
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function mount(store: MemoryStore) {
  return render(
    <TDSMobileAITProvider>
      <App repo={repository(store)} />
    </TDSMobileAITProvider>,
  );
}
function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
async function click(name: string) {
  fireEvent.click(await screen.findByRole("button", { name }));
}
test("근무처와 기록을 저장한 뒤 다시 열고 수정·삭제한다", async () => {
  const store = new MemoryStore();
  const app = mount(store);
  expect(
    screen.getByRole("heading", { level: 1, name: "쿠뻔치" }),
  ).toBeTruthy();
  expect(screen.getByRole("main").textContent).toContain(
    "일용직 근로자를 위한 근무 기록 및 급여 관리",
  );
  await screen.findByLabelText("근무처 이름");
  fill("근무처 이름", "센터");
  fill("시급 (원)", "12000");
  await click("저장하기");
  await click("근무 추가");
  fill("출근", "09:00");
  fill("퇴근", "17:00");
  await click("저장하기");
  await screen.findByText("세전 예상 96,000원");
  app.unmount();
  mount(store);
  await screen.findByText("세전 예상 96,000원");
  await click("수정");
  fill("퇴근", "18:00");
  await click("저장하기");
  await screen.findByText("세전 예상 114,000원");
  await click("삭제");
  await click("삭제 확인");
  await screen.findByText("이 달에 저장한 근무가 없어요.");
  expect((await repository(store).load()).records).toEqual([]);
});
test("손상된 데이터가 있으면 빈 장부를 저장하지 않는다", async () => {
  const store = new MemoryStore("{");
  mount(store);
  expect((await screen.findByRole("alert")).textContent).toContain("원본");
  expect(screen.queryByText("저장하기")).toBeNull();
  expect(store.raw).toBe("{");
});

test("저장 실패 후 입력한 설정을 유지해 다시 시도할 수 있다", async () => {
  const store = new MemoryStore();
  vi.spyOn(store, "write").mockRejectedValueOnce(new Error("full"));
  mount(store);
  await screen.findByLabelText("근무처 이름");
  fill("근무처 이름", "테스트");
  fill("시급 (원)", "12345");
  await click("저장하기");
  await screen.findByRole("alert");
  expect(store.raw).toBeNull();
  expect(screen.getByDisplayValue("12345")).toBeTruthy();
  await click("저장하기");
  await screen.findByText("근무 추가");
  expect((await repository(store).load()).sites[0].wage).toBe(12345);
});
