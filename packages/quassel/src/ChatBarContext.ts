import { createContext, useContext } from "react";
import type { ChatBarEntry } from "./options";

/** What a ChatPanel with a composer offers to what it contains; undefined outside of one. */
export interface ChatBarScope {
  readonly active: boolean;
  readonly register: (source: string, entries: readonly ChatBarEntry[]) => void;
  readonly unregister: (source: string) => void;
}

export const ChatBarContext = createContext<ChatBarScope | undefined>(undefined);

export interface ChatBarEntryState {
  readonly open: boolean;
}

export const ChatBarEntryContext = createContext<ChatBarEntryState | undefined>(undefined);

/** For content inside a bar entry: whether the entry is open; undefined outside of one. */
export const useChatBarEntry = (): ChatBarEntryState | undefined => useContext(ChatBarEntryContext);
