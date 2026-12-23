import { render, screen } from "@testing-library/react";
import { TDSMobileAITProvider } from "@toss/tds-mobile-ait";
import { expect, test, vi } from "vitest";
import App from "../src/app/App";

test("서비스 이름과 소개를 첫 화면에 표시한다", () => {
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
  render(
    <TDSMobileAITProvider>
      <App />
    </TDSMobileAITProvider>,
  );
  expect(
    screen.getByRole("heading", { level: 1, name: "쿠뻔치" }),
  ).toBeTruthy();
  expect(screen.getByRole("main").textContent).toContain(
    "일용직 근로자를 위한 근무 기록 및 급여 관리",
  );
});
