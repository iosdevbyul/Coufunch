import { createContext } from "react";
export type Decision = { question: string; action: () => void; label: string };
export const Confirm = createContext<(decision: Decision) => void>(() => {});
