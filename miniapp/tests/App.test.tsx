import { ServiceInfo } from "../src/app/ServiceInfo";
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
  screen,
} from "@testing-library/react";
import { TDSMobileAITProvider } from "@toss/tds-mobile-ait";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { tossBanners } from "../src/features/advertising/sdk";
import App from "../src/app/App";
import { MemoryStore } from "./memory";
import { repository } from "../src/data/repository";

import { IdentityError } from "../src/data/schema";
import { today } from "../src/app/presentation";
import { saveSite, saveEntry, payment } from "../src/data/records";
const bridge = vi.hoisted(() => ({
  back: () => {},
  insets: (() => {}) as (value: {
    top: number;
    left: number;
    right: number;
    bottom: number;
  }) => void,
  close: vi.fn(async () => {}),
  navigation: vi.fn(async () => {}),
}));
vi.mock("@apps-in-toss/web-framework", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@apps-in-toss/web-framework")>()),
  graniteEvent: {
    addEventListener: (_: string, { onEvent }: { onEvent: () => void }) => {
      bridge.back = onEvent;
      return () => {
        bridge.back = () => {};
      };
    },
  },
  NavigationBar: { setOptions: bridge.navigation },
  Screen: { close: bridge.close },
  SafeArea: {
    get: () => ({ top: 47, bottom: 24, left: 0, right: 0 }),
    subscribe: ({ onEvent }: { onEvent: typeof bridge.insets }) => {
      bridge.insets = onEvent;
      return () => {
        bridge.insets = () => {};
      };
    },
  },
}));
// TDS focus guards require a browser. Chrome exercises the real dialog separately.
vi.mock("@toss/tds-mobile", async (importOriginal) => {
  const module = await importOriginal<typeof import("@toss/tds-mobile")>();
  type Slots = {
    title: React.ReactNode;
    cancelButton: React.ReactNode;
    confirmButton: React.ReactNode;
  };
  return {
    ...module,
    ConfirmDialog: Object.assign(
      ({ title, cancelButton, confirmButton }: Slots) => (
        <div role="dialog">
          {title}
          {cancelButton}
          {confirmButton}
        </div>
      ),
      { Title: "h2", CancelButton: "button", ConfirmButton: "button" },
    ),
  };
});
beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(
    Date.parse("2026-12-17T09:00:00+09:00"),
  );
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
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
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
  expect(document.querySelector(".ad-host")).toBeNull();
  expect(screen.getByRole("status").textContent).toContain("불러오고");
  await screen.findByText("쿠뻔치");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
    "일하고 있나요?",
  );
  await screen.findByLabelText("근무처 이름");
  fill("근무처 이름", "센터");
  fill("급여 기준", "customHourly");
  fill("시급 (원)", "12000");
  await click("저장하기");
  await click("근무 추가");
  fill("출근", "09:00");
  fill("퇴근", "17:00");
  await click("저장하기");
  await screen.findByRole("article");
  app.unmount();
  mount(store);
  await screen.findByText("세전 예상 96,000원");
  await click("수정");
  fill("퇴근", "18:00");
  await click("저장하기");
  await screen.findByRole("article");
  await screen.findByText("세전 예상 114,000원");
  await click("삭제");
  await click("삭제 확인");
  await screen.findByText("이달에 저장한 근무가 없어요.");
  expect((await repository(store).load()).records).toEqual([]);
});
test("손상된 데이터가 있으면 빈 장부를 저장하지 않는다", async () => {
  enableTestBanners();
  const store = new MemoryStore("{");
  mount(store);
  expect((await screen.findByRole("alert")).textContent).toContain("원본");
  expect(screen.queryByText("저장하기")).toBeNull();
  expect(store.raw).toBe("{");
  expect(document.querySelector(".ad-host")).toBeNull();
  expect(tossBanners.initialize).not.toHaveBeenCalled();
});

test("저장 실패 후 입력한 설정을 유지해 다시 시도할 수 있다", async () => {
  const store = new MemoryStore();
  vi.spyOn(store, "write").mockRejectedValueOnce(new Error("full"));
  mount(store);
  await screen.findByLabelText("근무처 이름");
  fill("근무처 이름", "테스트");
  fill("급여 기준", "customHourly");
  fill("시급 (원)", "12345");
  await click("저장하기");
  await screen.findByRole("alert");
  expect(store.raw).toBeNull();
  expect(screen.getByDisplayValue("12345")).toBeTruthy();
  await click("저장하기");
  await screen.findByText("근무 추가");
  expect((await repository(store).load()).sites[0].wage).toBe(12345);
});

async function configured() {
  const store = new MemoryStore();
  const repo = repository(store);
  await repo.save(
    await repo.load(),
    saveSite({
      name: "근무처",
      mode: "customHourly",
      wage: 11000,
      weekStart: 1,
      nightEnabled: true,
      overtimeEnabled: true,
    }),
  );
  return store;
}
test("기본 뒤로가기는 확인창과 편집 화면을 먼저 닫고 홈에서만 종료한다", async () => {
  const store = await configured();
  mount(store);
  await click("근무 달력");
  expect(
    document.documentElement.style.getPropertyValue("--inset-bottom"),
  ).toBe("24px");
  await click("근무 추가");
  fill("출근", "11:30");
  act(bridge.back);
  await screen.findByRole("dialog");
  act(bridge.back);
  expect(screen.getByDisplayValue("11:30")).toBeTruthy();
  act(bridge.back);
  await click("버리기");
  await screen.findByRole("heading", { name: "근무 달력" });
  act(bridge.back);
  await screen.findByRole("heading", { name: "내 급여" });
  expect(bridge.navigation).toHaveBeenLastCalledWith({
    withBackButton: false,
    withTitle: true,
  });
  expect(bridge.close).not.toHaveBeenCalled();
  act(bridge.back);
  expect(bridge.close).toHaveBeenCalledOnce();
});
test("저장 중 사용자가 달라지면 이전 계정의 화면을 숨긴다", async () => {
  const store = await configured();
  mount(store);
  await click("근무 추가");
  fill("출근", "12:00");
  fill("퇴근", "16:00");
  vi.spyOn(store, "read").mockRejectedValueOnce(
    new IdentityError("사용자 변경"),
  );
  await click("저장하기");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "사용자 변경",
  );
  expect(screen.queryByDisplayValue("12:00")).toBeNull();
  expect((await repository(store).load()).records).toHaveLength(0);
});

function enableTestBanners() {
  vi.stubEnv("VITE_ADS_ENABLED", "true");
  vi.stubEnv("VITE_ADS_MODE", "test");
  vi.spyOn(tossBanners, "supported").mockReturnValue(true);
  vi.spyOn(tossBanners, "initialize").mockResolvedValue();
}
test("홈과 수입 분석에서만 배너 한 개를 연결하고 화면 전환 시 제거한다", async () => {
  enableTestBanners();
  const destroy = vi.fn();
  const attach = vi
    .spyOn(tossBanners, "attach")
    .mockImplementation((_group, host) => {
      host.append(document.createElement("iframe"));
      return { destroy };
    });
  const store = new MemoryStore();
  const app = mount(store);
  const slot = () => document.querySelector(".ad-host");
  await screen.findByLabelText("근무처 이름");
  expect(slot()).toBeNull();
  fill("근무처 이름", "근무처");
  fill("급여 기준", "customHourly");
  fill("시급 (원)", "12000");
  await click("저장하기");
  await waitFor(() => expect(attach).toHaveBeenCalledOnce());
  await click("다음 달");
  expect(attach).toHaveBeenCalledOnce();
  await click("근무 추가");
  expect(slot()).toBeNull();
  expect(destroy).toHaveBeenCalledOnce();
  fill("출근", "09:00");
  fill("퇴근", "17:00");
  await click("저장하기");
  await waitFor(() => expect(attach).toHaveBeenCalledTimes(2));
  await click("삭제");
  expect(slot()).toBeNull();
  await click("닫기");
  await click("수정");
  expect(slot()).toBeNull();
  await click("작성 취소");
  await click("근무 달력");
  expect(slot()).toBeNull();
  await click("수입 분석");
  await waitFor(() =>
    expect(document.querySelectorAll(".ad-host iframe")).toHaveLength(1),
  );
  await click("설정");
  expect(slot()).toBeNull();
  fireEvent.click(screen.getByText("근무처 설정"));
  expect(slot()).toBeNull();
  app.unmount();
  expect(destroy.mock.calls.length).toEqual(attach.mock.calls.length);
});
test("광고 연결 실패 후에도 급여와 지급액을 저장하고 다시 열 수 있다", async () => {
  enableTestBanners();
  vi.spyOn(tossBanners, "attach").mockImplementation(() => {
    throw new Error("offline");
  });
  const store = await configured();
  const app = mount(store);
  await waitFor(() =>
    expect(document.querySelector('[data-state="failed"]')).toBeTruthy(),
  );
  await click("근무 추가");
  fill("출근", "09:00");
  fill("퇴근", "17:00");
  await click("저장하기");
  await screen.findByText("세전 예상 88,000원");
  await click("지급액 입력");
  fireEvent.change(document.querySelector("input[name=amount]")!, {
    target: { value: "81000" },
  });
  await click("저장하기");
  await screen.findByText("81,000원");
  app.unmount();
  mount(store);
  await screen.findByText("81,000원");
  await click("수입 분석");
  expect(screen.getAllByText("88,000원").length).toBeGreaterThan(0);
  expect(screen.queryByRole("alert")).toBeNull();
  const row = (await repository(store).load()).records[0];
  expect(row.receipt?.amount).toBe(81000);
});

async function changeVisibility(hidden: boolean) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}
test("복귀하면 다른 창의 수정 내용을 표시하고 이전 확인창은 닫는다", async () => {
  const store = await configured();
  mount(store);
  await click("설정");
  await click("전체 데이터 삭제");
  await changeVisibility(true);
  const repo = repository(store);
  const b = await repo.load();
  await repo.save(b, (draft) => {
    draft.sites[0].name = "바뀐 근무처";
  });
  await changeVisibility(false);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("option", { name: "바뀐 근무처" })).toBeTruthy();
});
test("복귀 중 읽기 실패는 작성 중인 근무를 숨기고 재시도 후 복원한다", async () => {
  const store = await configured();
  mount(store);
  await click("근무 추가");
  fill("출근", "08:15");
  await changeVisibility(true);
  vi.spyOn(store, "read").mockRejectedValueOnce(Error());
  await changeVisibility(false);
  expect(screen.getByRole("alert")).toBe(document.activeElement);
  expect(screen.getByDisplayValue("08:15").closest("fieldset")?.hidden).toBe(
    true,
  );
  await click("다시 불러오기");
  await screen.findByRole("button", { name: "저장하기" });
  expect(screen.getByDisplayValue("08:15").closest("fieldset")?.hidden).toBe(
    false,
  );
});
test("다른 창에서 장부가 변경되면 작성 내용을 유지하고 덮어쓰기를 막는다", async () => {
  const store = await configured();
  mount(store);
  await click("근무 추가");
  fill("출근", "09:30");
  await changeVisibility(true);
  const repo = repository(store);
  const saved = await repo.save(await repo.load(), (b) => {
    b.sites = [];
  });
  await changeVisibility(false);
  expect(screen.getByDisplayValue("09:30")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "저장하기" }).matches(":disabled"),
  ).toBe(true);
  await click("다시 불러오기");
  await click("닫기");
  expect(screen.getByDisplayValue("09:30")).toBeTruthy();
  await click("다시 불러오기");
  fireEvent.click(screen.getByRole("dialog").querySelectorAll("button")[1]);
  await screen.findByLabelText("근무처 이름");
  expect(await repo.load()).toEqual(saved);
});
test("첫 설정에서 뒤로가기를 눌러도 작성 내용을 즉시 버리지 않는다", async () => {
  mount(new MemoryStore());
  await screen.findByLabelText("근무처 이름");
  fill("근무처 이름", "센터");
  act(bridge.back);
  await click("닫기");
  expect(screen.getByDisplayValue("센터")).toBeTruthy();
});

test("처음 시작할 때와 설정에서 개인정보와 이용 안내, 도움말을 볼 수 있다", async () => {
  const app = mount(new MemoryStore());
  await screen.findByText("서비스 정보");
  app.unmount();
  mount(await configured());
  await click("설정");
  for (const [label, content] of [
    ["개인정보 처리 안내", "익명 식별값"],
    ["서비스 이용 안내", "급여명세서"],
    ["고객 지원", "저장 여부"],
  ]) {
    fireEvent.click(screen.getByText(label));
    expect(screen.getByText(new RegExp(content)).closest("details")?.open).toBe(
      true,
    );
  }
  await click("전체 데이터 삭제");
  expect(screen.getByRole("dialog")).toBeTruthy();
});

test("복귀 후 사용자 확인이 끝나기 전에는 배너를 요청하지 않는다", async () => {
  enableTestBanners();
  const destroy = vi.fn();
  // Move past the session cooldown from a previously failed test banner.
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61000);
  const attach = vi.spyOn(tossBanners, "attach").mockReturnValue({ destroy });
  const store = await configured();
  mount(store);
  await waitFor(() => expect(attach).toHaveBeenCalledTimes(1));
  await changeVisibility(true);
  expect(destroy).toHaveBeenCalledTimes(1);
  let resume!: () => void;
  vi.spyOn(store, "read").mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resume = () => resolve(store.raw);
      }),
  );
  await changeVisibility(false);
  expect(document.querySelector(".ad-host")).toBeNull();
  expect(tossBanners.initialize).toHaveBeenCalledTimes(1);
  await act(async () => resume());
  await waitFor(() => expect(attach).toHaveBeenCalledTimes(2));
  await changeVisibility(true);
  vi.spyOn(store, "read").mockRejectedValueOnce(
    new IdentityError("사용자 변경"),
  );
  await changeVisibility(false);
  expect(document.querySelector(".ad-host")).toBeNull();
  expect(screen.getByRole("alert")).toBeTruthy();
});

test("승인된 안내문과 문의처가 있을 때만 전문과 연락 방법을 표시한다", () => {
  const { rerender } = render(<ServiceInfo notices={{}} />);
  expect(screen.queryByText("개인정보 처리방침")).toBeNull();
  expect(screen.queryByText("서비스 이용약관")).toBeNull();
  rerender(
    <ServiceInfo
      notices={{
        privacy: "처리방침 본문",
        terms: "약관 본문",
        support: "문의 방법",
      }}
    />,
  );
  for (const [label, body] of [
    ["개인정보 처리방침", "처리방침 본문"],
    ["서비스 이용약관", "약관 본문"],
    ["고객 지원", "문의 방법"],
  ]) {
    fireEvent.click(screen.getByText(label));
    expect(screen.getByText(body).closest("details")?.open).toBe(true);
  }
});

test("설정에 공개 만든이와 문의처를 표시하고 미승인 문안은 노출하지 않는다", async () => {
  mount(await configured());
  await click("설정");
  expect(screen.getByText("쿠뻔치 · Coufunch 0.1.0")).toBeTruthy();
  expect(
    screen.getByText("근무 기록과 예상 급여 관리 · 만든이 조끼"),
  ).toBeTruthy();
  fireEvent.click(screen.getByText("고객 지원"));
  expect(
    screen.getByText("coufunch.support@gmail.com").closest("details")?.open,
  ).toBe(true);
  expect(screen.queryByText("개인정보 처리방침")).toBeNull();
  expect(screen.queryByText("서비스 이용약관")).toBeNull();
});

test("저장소를 열 수 없어도 고객 지원 안내를 확인할 수 있다", async () => {
  const broken = new MemoryStore("{");
  mount(broken);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByText("고객 지원"));
  expect(
    screen.getByText("coufunch.support@gmail.com").closest("details")?.open,
  ).toBe(true);
  expect(broken.raw).toBe("{");
});

test("휴게 시각을 검증하고 공정과 휴게를 수정한 뒤 달력에 복원한다", async () => {
  const store = await configured();
  const app = mount(store);
  await click("근무 추가");
  fill("공정", "custom");
  fill("공정 이름", "  상품 검수  ");
  fill("출근", "08:00");
  fill("퇴근", "17:00");
  await click("＋ 휴게 추가");
  fill("휴게 시작 · 1번째", "12:00");
  fill("휴게 종료 · 1번째", "13:00");
  expect(screen.getByText("총 휴게 1시간 · 실근무 8시간")).toBeTruthy();
  await click("＋ 휴게 추가");
  fill("휴게 시작 · 2번째", "12:45");
  fill("휴게 종료 · 2번째", "13:15");
  await click("저장하기");
  expect((await screen.findByRole("alert")).textContent).toContain("겹쳐");
  expect((await repository(store).load()).records).toHaveLength(0);
  await click("휴게 2 삭제");
  await click("저장하기");
  await screen.findByText("공정 · 상품 검수");
  app.unmount();
  mount(store);
  await click("근무 달력");
  expect(screen.getByText("공정 · 상품 검수")).toBeTruthy();
  await click("수정");
  expect(screen.getByDisplayValue("상품 검수")).toBeTruthy();
  expect(screen.getByDisplayValue("12:00")).toBeTruthy();
  fill("공정", "허브");
  fill("휴게 종료 · 1번째", "12:30");
  await click("저장하기");
  await screen.findByText("공정 · 허브");
  expect((await repository(store).load()).records[0]).toMatchObject({
    process: "허브",
    breaks: [[240, 270]],
  });
});

async function calendarBook(paid = false) {
  const store = await configured();
  const repo = repository(store);
  const book = await repo.load();
  const id = book.sites[0].id;
  const date = today();
  await repo.save(book, (b) => {
    saveEntry(id, {
      start: date + "T08:00",
      duration: 120,
      status: "completed",
      breaks: [],
      holiday: false,
      process: "출고",
    })(b);
    if (paid) payment(b.records[0].id, { amount: 20000, basis: "net" })(b);
    saveEntry(id, {
      start: date + "T13:00",
      duration: 60,
      status: "applied",
      breaks: [],
      holiday: false,
      process: "입고",
    })(b);
  });
  return store;
}
function option(time: string, label: string) {
  const group = screen.getByRole("group", {
    name: new RegExp(time + ".*근무 상태"),
  });
  return within(group).getByRole("button", { name: label });
}
async function change(time: string, label: string) {
  fireEvent.click(option(time, label));
  await waitFor(() =>
    expect(option(time, label).getAttribute("aria-pressed")).toBe("true"),
  );
}

test("선택일의 두 근무 상태를 독립적으로 바꾸고 달력과 월별 수입을 다시 계산한다", async () => {
  const store = await calendarBook();
  const app = mount(store);
  await click("근무 달력");
  const selected = () => document.querySelector(".grid [aria-pressed=true]")!;
  expect(selected().getAttribute("aria-label")).toContain(
    "완료 1건 · 지원 1건",
  );
  await change("13:00", "확정");
  expect(selected().getAttribute("aria-label")).toContain(
    "완료 1건 · 확정 1건",
  );
  expect(selected().querySelector(".dots .confirmed")).toBeTruthy();
  await change("08:00", "지원");
  expect(selected().querySelector(".dots .completed")).toBeNull();
  expect(
    screen.getByText("완료 근무 세전 예상").parentElement?.textContent,
  ).toContain("0원");
  await click("수입 분석");
  expect(
    screen.getByText("확정 근무 (별도)").parentElement?.textContent,
  ).toContain("11,000원");
  expect(
    screen.getByText("지원 근무 (별도)").parentElement?.textContent,
  ).toContain("22,000원");
  await click("근무 달력");
  await change("13:00", "완료");
  await change("08:00", "완료");
  expect(selected().getAttribute("aria-label")).toContain("완료 2건");
  expect(
    screen.getByText("완료 근무 세전 예상").parentElement?.textContent,
  ).toContain("33,000원");
  await change("08:00", "확정");
  expect(option("13:00", "완료").getAttribute("aria-pressed")).toBe("true");
  await click("홈");
  expect(document.querySelector(".amount")?.textContent).toBe("11,000원");
  await click("수입 분석");
  expect(document.querySelector(".amount")?.textContent).toBe("11,000원");
  app.unmount();
  mount(store);
  await click("근무 달력");
  expect(option("08:00", "확정").getAttribute("aria-pressed")).toBe("true");
  expect(option("13:00", "완료").getAttribute("aria-pressed")).toBe("true");
  expect((await repository(store).load()).records).toHaveLength(2);
});

test("지급액이 있는 근무의 상태 변경은 명시적 확인 후 한 번에 저장한다", async () => {
  const store = await calendarBook(true);
  mount(store);
  await click("근무 달력");
  const before = store.raw;
  fireEvent.click(option("08:00", "지원"));
  await click("닫기");
  expect(store.raw).toBe(before);
  fireEvent.click(option("08:00", "확정"));
  await click("지급액 삭제 후 변경");
  await waitFor(() =>
    expect(option("08:00", "확정").getAttribute("aria-pressed")).toBe("true"),
  );
  const b = await repository(store).load();
  expect(b.revision).toBe(JSON.parse(before!).revision + 1);
  expect(b.records[0].receipt).toBeUndefined();
  expect(b.records[0].status).toBe("confirmed");
});
test("저장 실패 시 달력 상태와 급여를 그대로 유지한다", async () => {
  const store = await calendarBook();
  mount(store);
  await click("근무 달력");
  const before = store.raw;
  vi.spyOn(store, "write").mockRejectedValueOnce(Error());
  fireEvent.click(option("13:00", "완료"));
  await screen.findByRole("alert");
  expect(store.raw).toBe(before);
  expect(option("13:00", "지원").getAttribute("aria-pressed")).toBe("true");
  expect(
    screen.getByText("완료 근무 세전 예상").parentElement?.textContent,
  ).toContain("22,000원");
});
test("달력에 상단 안전 영역을 적용하고 회전 시 네 방향 값을 갱신한다", async () => {
  mount(await configured());
  await click("근무 달력");
  const inset = (side: string) =>
    document.documentElement.style.getPropertyValue("--inset-" + side);
  expect(inset("top")).toBe("47px");
  bridge.insets({ top: 59, bottom: 34, left: 0, right: 0 });
  expect(inset("top")).toBe("59px");
  bridge.insets({ top: 0, bottom: 21, left: 47, right: 47 });
  expect(["top", "bottom", "left", "right"].map(inset)).toEqual([
    "0px",
    "21px",
    "47px",
    "47px",
  ]);
});

test("새 근무처는 최저시급으로 시작하고 휴게와 야간수당을 바로 반영한다", async () => {
  const store = new MemoryStore();
  mount(store);
  await screen.findByLabelText("근무처 이름");
  expect(screen.queryByLabelText("시급 (원)")).toBeNull();
  fill("근무처 이름", "물류센터");
  await click("저장하기");
  await click("근무 추가");
  expect((await repository(store).load()).sites[0]).toMatchObject({
    mode: "minimumHourly",
    nightEnabled: true,
    overtimeEnabled: true,
  });
  expect(
    (screen.getByLabelText("급여 계산 방식") as HTMLSelectElement).value,
  ).toBe("minimumHourly");
  fill("근무일", "2026-05-04");
  fill("출근", "08:00");
  fill("퇴근", "17:00");
  await click("＋ 휴게 추가");
  fill("휴게 시작 · 1번째", "12:00");
  fill("휴게 종료 · 1번째", "13:00");
  expect(
    screen.getByText("세전 예상 급여").parentElement?.textContent,
  ).toContain("82,560원");
  fill("출근", "19:00");
  fill("퇴근", "04:00");
  expect(screen.queryByLabelText("다음 날 퇴근")).toBeNull();
  fill("휴게 시작 · 1번째 다음 날", "23:00");
  fill("휴게 종료 · 1번째 다음 날", "00:00");
  expect(screen.getByText("야간수당").parentElement?.textContent).toContain(
    "25,800원",
  );
  expect(
    screen.getByText("세전 예상 급여").parentElement?.textContent,
  ).toContain("108,360원");
});
test("직접 입력한 일급과 인센티브를 복원하고 달력과 수입 분석에 한 번만 더한다", async () => {
  const store = await configured();
  const app = mount(store);
  await click("근무 추가");
  fill("공정", "허브");
  fill("급여 계산 방식", "manualDaily");
  fill("일급 (원)", "120000");
  expect(
    screen.getByText("세전 예상 급여").parentElement?.textContent,
  ).toContain("120,000원");
  fill("출근", "08:00");
  fill("퇴근", "16:00");
  fill("조퇴 시각", "12:00");
  for (const invalid of ["0", "1.5", "-1", "1e5", "1000000000000"]) {
    fill("일급 (원)", invalid);
    expect(screen.queryByText("세전 예상 급여")).toBeNull();
  }
  fill("일급 (원)", "120000");
  expect(
    screen.getByText("세전 예상 급여").parentElement?.textContent,
  ).toContain("120,000원");
  fill("인센티브 (원)", "20000");
  expect(
    screen.getByText("세전 예상 급여").parentElement?.textContent,
  ).toContain("140,000원");
  expect(screen.queryByText("야간수당")).toBeNull();
  await click("저장하기");
  await screen.findByText("세전 예상 140,000원");
  app.unmount();
  mount(store);
  await click("근무 달력");
  expect(
    screen.getByText("완료 근무 세전 예상").parentElement?.textContent,
  ).toContain("140,000원");
  await change("08:00", "지원");
  await change("08:00", "완료");
  await click("수정");
  expect(screen.getByDisplayValue("일급 직접 입력")).toBeTruthy();
  expect(screen.getByDisplayValue("허브")).toBeTruthy();
  expect(screen.getByDisplayValue("120000")).toBeTruthy();
  expect(screen.getByDisplayValue("20000")).toBeTruthy();
  fill("일급 (원)", "125000");
  await click("저장하기");
  await screen.findByText("세전 예상 145,000원");
  await click("수입 분석");
  expect(document.querySelector(".amount")?.textContent).toBe("145,000원");
  expect(screen.getByText("일급").parentElement?.textContent).toContain(
    "125,000원",
  );
  expect(screen.getByText("인센티브").parentElement?.textContent).toContain(
    "20,000원",
  );
  expect(screen.queryByText("야간수당")).toBeNull();
});

test("휴게를 시각으로 입력하고 자정과 공휴일을 출근일 기준으로 자동 처리한다", async () => {
  const store = await configured();
  const app = mount(store);
  await click("근무 추가");
  fill("근무일", "2026-12-24");
  fill("출근", "21:00");
  fill("퇴근", "03:00");
  expect(screen.getByText("21:00 – 다음 날 03:00")).toBeTruthy();
  expect(
    document.querySelector(
      '.times input[type="checkbox"],input[name="holiday"]',
    ),
  ).toBeNull();
  await click("＋ 휴게 추가");
  const start = screen.getByLabelText("휴게 시작 · 1번째");
  expect(start.getAttribute("type")).toBe("time");
  fill("휴게 시작 · 1번째", "00:00");
  fill("휴게 종료 · 1번째", "00:30");
  expect(screen.getByText("총 휴게 30분 · 실근무 5시간 30분")).toBeTruthy();
  const amount = () =>
    screen.getByText("세전 예상 급여").parentElement?.textContent;
  expect(amount()).toContain("85,250원");
  fill("근무일", "2026-12-25");
  expect(screen.getByText("성탄절 · 휴일수당 자동 적용")).toBeTruthy();
  expect(amount()).toContain("115,500원");
  fill("급여 계산 방식", "manualDaily");
  fill("일급 (원)", "120000");
  expect(amount()).toContain("120,000원");
  fill("급여 계산 방식", "customHourly");
  expect(amount()).toContain("115,500원");
  await click("저장하기");
  await screen.findByText("세전 예상 115,500원");
  expect((await repository(store).load()).records[0]).toMatchObject({
    duration: 360,
    breaks: [[180, 210]],
    holiday: true,
  });
  app.unmount();
  mount(store);
  await click("근무 달력");
  await click("2026-12-25 근무 1건 · 성탄절 · 완료 1건");
  expect(
    screen.getByText("완료 근무 세전 예상").parentElement?.textContent,
  ).toContain("115,500원");
  await click("수정");
  expect(screen.getByDisplayValue("00:30")).toBeTruthy();
  fill("근무일", "2027-02-09");
  expect(screen.getByText("설날 대체공휴일 · 휴일수당 자동 적용")).toBeTruthy();
  fill("근무일", "2027-02-10");
  expect(amount()).toContain("85,250원");
  await click("저장하기");
  await screen.findByText("세전 예상 85,250원");
  expect((await repository(store).load()).records[0].holiday).toBe(false);
});

test("야간 조퇴 시각과 예정 퇴근을 각각 복원하고 새 근무에는 조퇴를 복사하지 않는다", async () => {
  const store = await configured();
  const app = mount(store);
  await click("근무 추가");
  fill("출근", "21:00");
  fill("퇴근", "03:00");
  await click("＋ 휴게 추가");
  fill("휴게 시작 · 1번째", "00:00");
  fill("휴게 종료 · 1번째", "00:30");
  fill("조퇴 시각", "01:30");
  expect(screen.getByText("총 휴게 30분 · 실근무 4시간")).toBeTruthy();
  expect(
    screen.getByText("세전 예상 급여").parentElement?.textContent,
  ).toContain("60,500원");
  await click("저장하기");
  await screen.findByText("21:00 – 다음 날 01:30 조퇴");
  expect((await repository(store).load()).records[0]).toMatchObject({
    duration: 270,
    scheduled: 360,
    breaks: [[180, 210]],
  });
  app.unmount();
  mount(store);
  await click("수정");
  expect((screen.getByLabelText("예정 퇴근") as HTMLInputElement).value).toBe(
    "03:00",
  );
  expect((screen.getByLabelText("조퇴 시각") as HTMLInputElement).value).toBe(
    "01:30",
  );
  await click("조퇴 취소");
  expect(screen.getByText("총 휴게 30분 · 실근무 5시간 30분")).toBeTruthy();
  fill("조퇴 시각", "02:00");
  await click("저장하기");
  await screen.findByText("21:00 – 다음 날 02:00 조퇴");
  await click("근무 추가");
  expect((screen.getByLabelText("퇴근") as HTMLInputElement).value).toBe(
    "03:00",
  );
  expect((screen.getByLabelText("조퇴 시각") as HTMLInputElement).value).toBe(
    "",
  );
});

test("근무 작성 중 추가한 근무처를 선택하고 작성 중인 값과 함께 복원한다", async () => {
  const store = await configured();
  const app = mount(store);
  await click("근무 추가");
  fill("공정", "허브");
  fill("급여 계산 방식", "manualDaily");
  fill("일급 (원)", "120000");
  fill("인센티브 (원)", "20000");
  fill("출근", "21:00");
  fill("퇴근", "03:00");
  fill("조퇴 시각", "01:30");
  await click("근무처 추가");
  fill("근무처 이름", "인천");
  await click("저장하기");
  await screen.findByRole("heading", { name: "근무 추가" });
  expect(screen.getByDisplayValue("인천")).toBe(
    screen.getByLabelText("근무처"),
  );
  await click("저장하기");
  await screen.findByText("세전 예상 140,000원");
  app.unmount();
  const book = await repository(store).load();
  expect(book.sites.map((s) => s.name)).toEqual(["근무처", "인천"]);
  expect(book.records).toHaveLength(1);
  expect(book.records[0]).toMatchObject({
    workplace: book.sites[1].id,
    process: "허브",
    duration: 270,
    scheduled: 360,
  });
  mount(store);
  await click("근무 추가");
  fill("근무처", book.sites[0].id);
  expect(screen.getByDisplayValue("근무처 시급 11,000원")).toBeTruthy();
  fill("근무처", book.sites[1].id);
  expect(screen.getByDisplayValue("최저시급 기준 자동 계산")).toBeTruthy();
  expect(screen.getByDisplayValue("21:00")).toBeTruthy();
});
test("근무처 이름과 시급을 수정해도 저장한 근무는 이전 시급으로 계산한다", async () => {
  const store = await configured();
  mount(store);
  await click("근무 추가");
  fill("출근", "09:00");
  fill("퇴근", "17:00");
  await click("저장하기");
  await screen.findByText("세전 예상 88,000원");
  await click("수정");
  await click("근무처 수정");
  fill("근무처 이름", "서울");
  fill("시급 (원)", "15000");
  await click("저장하기");
  await screen.findByRole("heading", { name: "근무 수정" });
  expect(screen.getByDisplayValue("서울")).toBe(
    screen.getByLabelText("근무처"),
  );
  await click("저장하기");
  await screen.findByText("세전 예상 88,000원");
  const book = await repository(store).load();
  expect(book.sites).toHaveLength(1);
  expect(book.sites[0]).toMatchObject({ name: "서울", wage: 15000 });
  expect(book.records[0]).toMatchObject({
    workplace: book.sites[0].id,
    rate: 11000,
  });
  await click("근무 추가");
  expect(
    screen.getByText("세전 예상 급여").parentElement?.textContent,
  ).toContain("120,000원");
});
test("선택 목록에서 근무처 추가 후 뒤로 가면 근무처 변경만 취소한다", async () => {
  const store = await configured();
  mount(store);
  await click("근무 추가");
  fill("출근", "08:30");
  fill("근무처", "");
  fill("근무처 이름", "취소할 이름");
  act(bridge.back);
  await click("근무처 변경 취소");
  expect(screen.getByDisplayValue("08:30")).toBeTruthy();
  expect(screen.getByDisplayValue("근무처")).toBe(
    screen.getByLabelText("근무처"),
  );
  expect((await repository(store).load()).sites).toHaveLength(1);
  act(bridge.back);
  expect(screen.getByRole("dialog")).toBeTruthy();
});
test("근무처 저장 실패 후 재시도하면 새 근무처만 한 번 저장한다", async () => {
  const store = await configured();
  mount(store);
  await click("근무 추가");
  await click("근무처 추가");
  fill("근무처 이름", "광주");
  vi.spyOn(store, "write").mockRejectedValueOnce(new Error("full"));
  await click("저장하기");
  await screen.findByRole("alert");
  expect(screen.getByDisplayValue("광주")).toBeTruthy();
  await click("저장하기");
  await screen.findByRole("heading", { name: "근무 추가" });
  const book = await repository(store).load();
  expect(book.sites.map((s) => s.name)).toEqual(["근무처", "광주"]);
  expect(book.records).toHaveLength(0);
});
