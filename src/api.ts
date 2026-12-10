import type { Event } from './model/types';

/** Фейковый API: 300–800 мс ожидания и 20% ошибок, без настоящего сервера. */
export async function mutate(_event: Event): Promise<void> {
  const delay = 300 + Math.floor(Math.random() * 501);
  await new Promise<void>(resolve => setTimeout(resolve, delay));
  if (Math.random() < 0.2) throw new Error('Сервер отклонил изменение');
}
