import { AxiosInstance } from 'axios';

/** The hosted backend sleeps when idle and needs up to about a minute to start again. */
const SLOW_MS = 4000;
/** A server that answered this recently is awake: a slow request is then just slow (e.g. an AI reply). */
const AWAKE_MS = 10 * 60 * 1000;

const pending = new Map<object, number>();
const listeners = new Set<(waking: boolean) => void>();
let lastAnswerAt = -Infinity;
let waking = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function update() {
  clearTimeout(timer);
  const now = performance.now();
  const oldest = pending.size ? Math.min(...pending.values()) : null;
  const asleep = oldest !== null && now - lastAnswerAt > AWAKE_MS;
  const next = asleep && now - oldest >= SLOW_MS;
  if (asleep && !next) timer = setTimeout(update, SLOW_MS - (now - oldest));
  if (next !== waking) {
    waking = next;
    listeners.forEach(l => l(waking));
  }
}

function settle(config: object | undefined, status: number | undefined) {
  if (config) pending.delete(config);
  // 502-504 come from the proxy in front of a server that is not up yet
  if (status !== undefined && !(status >= 502 && status <= 504)) lastAnswerAt = performance.now();
  update();
}

export function trackServerWake(client: Pick<AxiosInstance, 'interceptors'>) {
  client.interceptors.request.use(config => {
    pending.set(config, performance.now());
    update();
    return config;
  });
  client.interceptors.response.use(
    response => {
      settle(response.config, response.status);
      return response;
    },
    error => {
      settle(error.config, error.response?.status);
      return Promise.reject(error);
    }
  );
}

export function onServerWaking(listener: (waking: boolean) => void) {
  listeners.add(listener);
  listener(waking);
  return () => { listeners.delete(listener); };
}
