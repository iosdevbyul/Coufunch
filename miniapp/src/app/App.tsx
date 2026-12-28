import { ServiceInfo } from "./ServiceInfo";
import { Banner } from "../features/advertising/Banner";
import { bannerFor } from "../features/advertising/config";
import { ConfirmDialog } from "@toss/tds-mobile";
import { lazy, Suspense, useState, useEffect, useRef, useMemo } from "react";
import type { Repository } from "../data/repository";
import {
  DataError,
  IdentityError,
  empty,
  type Book,
  type Site,
} from "../data/schema";
import { monthly } from "../data/records";
import { PayError } from "../domain/shift";
import {
  WorkplaceForm,
  EntryForm,
  ProfileForm,
  ReceiptForm,
  RuleForm,
  PreferencesForm,
  PatternForm,
  type Save,
} from "./Editors";
import { Confirm, type Decision } from "./dialog";
import {
  Calendar,
  Home,
  Income,
  Settings,
  Month,
  type Panel,
  type Tab,
  type View,
} from "./Screens";
import { today } from "./presentation";
import { Icon } from "./Artwork";
import { usePlatform, closeMiniapp } from "./platform";

const Mission =
  import.meta.env.DEV && import.meta.env.VITE_VEST_ESCAPE === "true"
    ? lazy(() => import("../features/vest-escape/Mission"))
    : null;

const destinations = {
  home: "홈",
  calendar: "근무 달력",
  income: "수입 분석",
  settings: "설정",
};
function message(error: unknown) {
  if (error instanceof DataError) return error.message;
  if (error instanceof PayError)
    return error.message === "invalidBreak"
      ? "휴게 시작과 종료를 근무 시간 안에 입력해 주세요."
      : "근무일과 출퇴근 시간을 확인해 주세요.";
  return "저장소에 접근하지 못했어요. 다시 불러와 저장 여부를 확인해 주세요.";
}
export default function App({ repo }: { repo: Repository }) {
  const [book, setBook] = useState<Book>();
  const [error, setError] = useState("");
  const [read, setRead] = useState<
    "loading" | "active" | "hidden" | "checking" | "blocked"
  >(document.hidden ? "hidden" : "loading");
  const masked = read !== "active";
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [day, setDay] = useState(today());
  const [tab, setTab] = useState<Tab>("home");
  const [decision, ask] = useState<Decision>();
  const page = useRef<HTMLElement>(null);
  const resumeScroll = useRef<number>();
  const lock = useRef(false);
  const dirty = useRef(false);
  const scroll = useRef(0);
  const [panel, setPanel] = useState<Panel | "mission">();
  const missionBack = useRef<() => void>();
  const [edit, setEdit] = useState<string>();
  // The entry stays mounted while its workplace is being edited.
  const [siteEditor, setSiteEditor] = useState<{
    site?: Site;
    done: (saved: Site) => void;
    entryDirty: boolean;
  }>();
  function openSite(site: Site | undefined, done: (saved: Site) => void) {
    setSiteEditor({ site, done, entryDirty: dirty.current });
    dirty.current = false;
    setError("");
  }
  function returnToEntry() {
    dirty.current = siteEditor?.entryDirty ?? false;
    setSiteEditor(undefined);
    if (!stale) setError("");
  }
  function reload() {
    setBook(undefined);
    setPanel(undefined);
    setSiteEditor(undefined);
    setEdit(undefined);
    setTab("home");
    ask(undefined);
    setError("");
    dirty.current = false;
    setStale(false);
    setRead("loading");
  }
  useEffect(() => {
    function visibility() {
      if (document.hidden)
        resumeScroll.current = page.current?.scrollTop || window.scrollY;
      setRead(document.hidden ? "hidden" : "checking");
    }
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);
  // Cancel old reads on backgrounding. A resume during a write waits for its result.
  useEffect(() => {
    if (busy || (read !== "loading" && read !== "checking")) return;
    let active = true;
    repo.load(book).then(
      (next) => {
        if (!active) return;
        if (!book) {
          setStale(false);
          setSelected(next.records[next.records.length - 1]?.workplace ?? "");
          setDay(today());
        }
        if (next !== book) {
          ask(undefined);
          if (book && (dirty.current || siteEditor?.entryDirty)) {
            setStale(true);
            setError(
              "저장 내용이 바뀌었어요. 입력한 내용을 확인한 뒤 다시 불러와 주세요.",
            );
          } else {
            setPanel(undefined);
            setSiteEditor(undefined);
            setEdit(undefined);
            setBook(next);
            setError("");
            if (!next.sites.length) setTab("home");
          }
        }
        setRead("active");
      },
      (e) => {
        if (!active) return;
        ask(undefined);
        if (e instanceof IdentityError) {
          setBook(undefined);
          setPanel(undefined);
          setSiteEditor(undefined);
          setTab("home");
          dirty.current = false;
        }
        setRead("blocked");
        setError(message(e));
      },
    );
    return () => {
      active = false;
    };
  }, [repo, book, read, busy, siteEditor]);
  const site = book?.sites.find((s) => s.id === selected) ?? book?.sites[0];
  const month = day.slice(0, 7);
  const report = useMemo(
    () => (book && site ? monthly(book, site.id, month) : undefined),
    [book, site, month],
  );
  const entry = book?.records.find((r) => r.id === edit);
  function open(next: Panel, id?: string) {
    scroll.current = page.current?.scrollTop || window.scrollY;
    dirty.current = false;
    setEdit(id);
    setPanel(next);
    setError("");
  }
  function go(next: Tab) {
    if (page.current) page.current.scrollTop = 0;
    setTab(next);
    setError("");
    scroll.current = 0;
    document.documentElement.scrollTop = 0;
  }
  function dismiss() {
    if (stale) return reload();
    setPanel(undefined);
    setSiteEditor(undefined);
    setEdit(undefined);
    setError("");
    dirty.current = false;
  }
  function close() {
    return closeMiniapp().catch(() =>
      setError("화면 위의 닫기 버튼으로 종료해 주세요."),
    );
  }
  function back() {
    if (decision) {
      ask(undefined);
      return;
    }
    if (lock.current || read === "hidden" || read === "checking") return;
    if (read === "blocked") {
      void close();
      return;
    }
    if (Mission && panel === "mission") {
      if (missionBack.current) missionBack.current();
      else dismiss();
      return;
    }
    if (siteEditor) {
      if (dirty.current)
        ask({
          question: "근무처 변경을 취소하고 근무 작성으로 돌아갈까요?",
          label: "근무처 변경 취소",
          action: returnToEntry,
        });
      else returnToEntry();
      return;
    }
    if (panel || (!site && dirty.current)) {
      if (dirty.current)
        ask({
          question: "저장하지 않은 변경 사항을 버릴까요?",
          label: "버리기",
          action: panel ? dismiss : close,
        });
      else dismiss();
    } else if (tab !== "home") go("home");
    else void close();
  }
  usePlatform(back, !!panel || tab !== "home");
  useEffect(() => {
    const main = page.current;
    main?.focus({ preventScroll: true });
    const scroller = main?.classList.contains("dashboard")
      ? main
      : document.documentElement;
    scroller.scrollTop = panel ? 0 : scroll.current;
  }, [panel, tab, siteEditor]);
  useEffect(() => {
    if (read === "active" && resumeScroll.current !== undefined) {
      const main = page.current;
      const target = main?.classList.contains("dashboard")
        ? main
        : document.documentElement;
      if (!error) target.scrollTop = resumeScroll.current;
      resumeScroll.current = undefined;
    }
  }, [read, error]);
  useEffect(() => {
    if (error)
      page.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  }, [error]);
  const save: Save = async (change, date, last, workplace) => {
    if (!book || lock.current || masked || stale) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await repo.save(book, change);
      setBook(result);
      if (siteEditor) {
        const saved = siteEditor.site
          ? result.sites.find((s) => s.id === siteEditor.site?.id)!
          : result.sites[result.sites.length - 1];
        siteEditor.done(saved);
        returnToEntry();
        if (!siteEditor.site) dirty.current = true;
        return;
      }
      if (last) setSelected(result.sites[result.sites.length - 1].id);
      if (workplace) setSelected(workplace);
      if (date) setDay(date);
      if (!result.sites.length || !site) {
        go("home");
        setDay(today());
        setSelected("");
      }
      dismiss();
    } catch (e) {
      if (e instanceof IdentityError) {
        dirty.current = false;
        setRead("blocked");
        setBook(undefined);
        setPanel(undefined);
        setSiteEditor(undefined);
        setTab("home");
        ask(undefined);
      }
      setError(message(e));
      if (page.current) page.current.scrollTop = 0;
      document.documentElement.scrollTop = 0;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (Mission && panel === "mission")
    return (
      <Suspense
        fallback={<main role="status">출고 구역을 준비하고 있어요.</main>}
      >
        <Mission back={missionBack} exit={dismiss} />
      </Suspense>
    );
  const view: View | undefined =
    book && site && report
      ? { site, book, report, day, setDay, open, save, tab: go }
      : undefined;
  const editing = !!panel || !site;
  const banner = editing || masked || stale ? null : bannerFor(tab);
  return (
    <Confirm.Provider value={ask}>
      <main
        ref={page}
        className={editing ? "editing" : "dashboard"}
        tabIndex={-1}
      >
        {error && (
          <div className="alert" role="alert" tabIndex={-1}>
            {error}
            <button
              className="text"
              disabled={busy}
              onClick={() => {
                if (read === "blocked") {
                  setError("");
                  setRead("checking");
                  return;
                }
                if ((dirty.current || siteEditor?.entryDirty) && book)
                  ask({
                    question: "수정한 내용을 버리고 다시 불러올까요?",
                    label: "다시 불러오기",
                    action: reload,
                  });
                else reload();
              }}
            >
              다시 불러오기
            </button>
          </div>
        )}
        {read === "blocked" && <ServiceInfo />}
        {masked && read !== "blocked" && (
          <p role="status" className="empty">
            기록을 불러오고 있어요.
          </p>
        )}
        {book && (
          <fieldset
            disabled={busy || masked || stale}
            hidden={masked}
            onChange={() => {
              if (editing) dirty.current = true;
            }}
          >
            {editing ? (
              <div
                className="sheet"
                key={panel ?? "onboarding"}
                onClick={(e) => {
                  if (
                    e.target instanceof Element &&
                    e.target.closest("[data-edits-time]")
                  )
                    dirty.current = true;
                }}
                onInput={() => {
                  dirty.current = true;
                }}
              >
                {(!site || panel === "site" || panel === "addSite") && (
                  <WorkplaceForm
                    site={panel === "site" ? site : undefined}
                    save={save}
                  />
                )}
                {panel === "preferences" && (
                  <PreferencesForm book={book} save={save} />
                )}
                {site && report && (
                  <>
                    {panel === "entry" && (
                      <>
                        <div hidden={!!siteEditor}>
                          <EntryForm
                            book={book}
                            site={site}
                            entry={entry}
                            day={day}
                            save={save}
                            openSite={openSite}
                          />
                        </div>
                        {siteEditor && (
                          <WorkplaceForm
                            fromEntry
                            site={siteEditor.site}
                            save={save}
                          />
                        )}
                      </>
                    )}
                    {panel === "receipt" && entry && (
                      <ReceiptForm entry={entry} save={save} />
                    )}
                    {panel === "rule" && (
                      <RuleForm
                        site={site}
                        rule={site.rules.find((r) => r.id === edit)}
                        save={save}
                      />
                    )}
                    {panel === "pattern" && (
                      <PatternForm
                        site={site}
                        item={site.patterns?.find((t) => t.id === edit)}
                        save={save}
                      />
                    )}
                    {panel === "profile" && (
                      <ProfileForm
                        site={site}
                        profile={report.profile}
                        month={month}
                        save={save}
                      />
                    )}
                  </>
                )}
                {!site && <ServiceInfo />}
                {panel && (
                  <button className="cancel" onClick={back}>
                    {siteEditor ? "근무 작성으로 돌아가기" : "작성 취소"}
                  </button>
                )}
              </div>
            ) : (
              view && (
                <>
                  <header className="pageHead">
                    <h1>{tab === "home" ? "내 급여" : destinations[tab]}</h1>
                    <label className="picker">
                      <Icon name="shift" size={18} />
                      <select
                        aria-label="근무처 선택"
                        value={site.id}
                        onChange={(e) => setSelected(e.target.value)}
                      >
                        {book.sites.map((s) => (
                          <option value={s.id} key={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <Icon name="down" size={16} />
                    </label>
                  </header>
                  {Mission && tab === "settings" && (
                    <button
                      type="button"
                      className="menu"
                      onClick={() => setPanel("mission")}
                    >
                      조끼 탈출 · 자판기 미션
                    </button>
                  )}
                  <Month day={day} setDay={setDay} />
                  {tab === "home" && <Home {...view} />}
                  {tab === "calendar" && <Calendar {...view} />}
                  {tab === "income" && <Income {...view} />}
                  {tab === "settings" && (
                    <Settings
                      view={view}
                      reset={() =>
                        save((b) => {
                          Object.assign(b, empty(), { revision: b.revision });
                          delete b.preferences;
                        })
                      }
                    />
                  )}
                  {banner && !decision && !busy && !error && (
                    <Banner key={banner.placement} config={banner} />
                  )}
                  <nav aria-label="주요 메뉴">
                    {(Object.keys(destinations) as Tab[]).map((key) => (
                      <button
                        key={key}
                        aria-current={key === tab ? "page" : undefined}
                        onClick={() => go(key)}
                      >
                        <Icon name={key} />
                        {destinations[key]}
                      </button>
                    ))}
                  </nav>
                </>
              )
            )}
            {busy && (
              <p className="progress" role="status">
                저장 중이에요.
              </p>
            )}
          </fieldset>
        )}
      </main>
      {decision && !masked && (
        <ConfirmDialog
          open
          closeOnBackEvent={false}
          onClose={() => ask(undefined)}
          title={<ConfirmDialog.Title>{decision.question}</ConfirmDialog.Title>}
          cancelButton={
            <ConfirmDialog.CancelButton
              type="button"
              onClick={() => ask(undefined)}
            >
              닫기
            </ConfirmDialog.CancelButton>
          }
          confirmButton={
            <ConfirmDialog.ConfirmButton
              type="button"
              onClick={() => {
                ask(undefined);
                decision.action();
              }}
            >
              {decision.label}
            </ConfirmDialog.ConfirmButton>
          }
        />
      )}
    </Confirm.Provider>
  );
}
