import { useEffect, useState } from 'react';

/** Пользовательский хук с отложенной записью, чтобы не писать при каждом рендере. */
export function useLocalStorage<T>(key: string, initialValue: () => T, debounceMs = 450) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) as T : initialValue();
    } catch (error) {
      console.warn('Не удалось прочитать localStorage:', error);
      return initialValue();
    }
  });

  useEffect(() => {
    const flush = () => {
      try { localStorage.setItem(key, JSON.stringify(value)); }
      catch (error) { console.warn('Не удалось сохранить localStorage:', error); }
    };
    const timer = window.setTimeout(flush, debounceMs);
    // Если пользователь закрывает вкладку до истечения debounce, данные всё равно сохранятся.
    window.addEventListener('pagehide', flush);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', flush);
    };
  }, [key, value, debounceMs]);

  return [value, setValue] as const;
}
