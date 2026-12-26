import { DataError, empty, validate, type Book } from "./schema";
export interface Store {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
}
export type Change = (book: Book) => void;
export interface Repository {
  load(current?: Book): Promise<Book>;
  save(current: Book, change: Change): Promise<Book>;
}
function decode(raw: string | null) {
  if (raw === null) return empty();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new DataError("저장 데이터에 오류가 있어요. 원본은 유지됩니다.");
  }
  if (data?.version !== 1)
    throw new DataError(
      "지원하지 않는 저장 버전이에요. 업데이트를 확인해 주세요.",
    );
  try {
    return validate(data);
  } catch {
    throw new DataError("저장 데이터에 오류가 있어요. 원본은 유지됩니다.");
  }
}

// All views in this runtime share one writer. Re-read before writing to detect stale views.
let writer = Promise.resolve();
export function repository(store: Store): Repository {
  const originals = new WeakMap<Book, string | null>();
  function snapshot(raw: string | null) {
    const book = decode(raw);
    originals.set(book, raw);
    return book;
  }
  return {
    async load(current) {
      await writer;
      const raw = await store.read();
      // A resume check must compare the actual document even if revisions coincide.
      return current && originals.get(current) === raw
        ? current
        : snapshot(raw);
    },
    save(current, change) {
      const task = writer.then(async () => {
        const raw = await store.read();
        if (!originals.has(current) || originals.get(current) !== raw)
          throw new DataError("저장 내용이 변경됐어요. 다시 불러와 주세요.");
        const draft = decode(raw);
        change(draft);
        draft.revision++;
        const encoded = JSON.stringify(validate(draft));
        await store.write(encoded);
        if ((await store.read()) !== encoded)
          throw new DataError(
            "저장 결과를 확인할 수 없어요. 다시 불러와 주세요.",
          );
        return snapshot(encoded);
      });
      writer = task.then(
        () => {},
        () => {},
      );
      return task;
    },
  };
}
