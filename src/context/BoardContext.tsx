import {
  createContext, useCallback, useContext, useEffect, useReducer, useRef, useState,
  type ReactNode,
} from 'react';
import { mutate } from '../api';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { initStore, storeReducer } from '../model/reducer';
import { createSeed } from '../model/seed';
import type { Data, Event, Store } from '../model/types';

const STORAGE_KEY = 'orbit-board-data-v1';
const CHANNEL_NAME = 'orbit-board-sync-v1';

type ContextType = {
  state: Store;
  change: (event: Event) => void;
  toast: string | null;
  clearToast: () => void;
};

const BoardContext = createContext<ContextType | null>(null);

export function BoardProvider({ children, initialData }: { children: ReactNode; initialData?: Data }) {
  const [saved, setSaved] = useLocalStorage<Data>(STORAGE_KEY, () => initialData ?? createSeed());
  const [state, dispatch] = useReducer(storeReducer, saved, initStore);
  const [toast, setToast] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());
  const currentTab = useRef(crypto.randomUUID());
  const lastClock = useRef(0);
  const skipSync = useRef(true);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (!('BroadcastChannel' in window)) return;
    const instance = new BroadcastChannel(CHANNEL_NAME);
    channel.current = instance;
    instance.onmessage = (message: MessageEvent<{ source: string; clock: number; snapshot: Data }>) => {
      const payload = message.data;
      if (!payload || payload.source === currentTab.current || payload.clock <= lastClock.current) return;
      lastClock.current = payload.clock;
      skipSync.current = true;
      dispatch({ type: 'REMOTE', snapshot: payload.snapshot });
    };
    return () => { instance.close(); channel.current = null; };
  }, []);

  useEffect(() => {
    setSaved(state.timeline.present);
    if (skipSync.current) {
      skipSync.current = false;
      return;
    }
    const clock = Math.max(Date.now(), lastClock.current + 1);
    lastClock.current = clock;
    channel.current?.postMessage({ source: currentTab.current, clock, snapshot: state.timeline.present });
  }, [state.timeline.present, setSaved]);

  const change = useCallback((event: Event) => {
    const tx = crypto.randomUUID();
    // UI и история изменяются СРАЗУ; API обрабатывает запросы строго по очереди.
    dispatch({ type: 'OPTIMISTIC', tx, event });
    queue.current = queue.current.then(async () => {
      try {
        await mutate(event);
        dispatch({ type: 'ACK', tx });
      } catch {
        dispatch({ type: 'REJECT', tx });
        setToast('Изменение не сохранено: ошибка API. Выполнен откат.');
      }
    });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);
  return (
    <BoardContext.Provider value={{ state, change, toast, clearToast }}>
      {children}
    </BoardContext.Provider>
  );
}

export function useBoard() {
  const context = useContext(BoardContext);
  if (!context) throw new Error('useBoard используется вне BoardProvider');
  return context;
}
