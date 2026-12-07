import type { Page } from "@playwright/test";

// Un telefono finto: `push` = ha PushManager, `permesso` = stato iniziale, `home` = sito sulla Home, `ios` = user agent iPhone
export async function telefono(page: Page, o: { push?: boolean; permesso?: string; home?: boolean; ios?: boolean; iscritto?: boolean; rifiuta?: boolean } = {}) {
  await page.addInitScript((p) => {
    const w = window as unknown as Record<string, unknown>;
    // lo user agent lo decidiamo noi: il telefono simulato "iPhone" ne ha già uno da iPhone
    Object.defineProperty(navigator, "userAgent", { get: () => (p.ios ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" : "Mozilla/5.0 (Linux; Android 14; Pixel 7)") });
    Object.defineProperty(navigator, "platform", { get: () => (p.ios ? "iPhone" : "Linux armv8l") });
    Object.defineProperty(navigator, "standalone", { get: () => p.home, configurable: true });
    const origMatch = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q.includes("standalone") ? ({ ...origMatch(q), matches: p.home } as MediaQueryList) : origMatch(q));
    if (!p.push) {
      delete w.PushManager;
      return;
    }
    let sub: object | null = p.iscritto
      ? { endpoint: "https://push.esempio.test/ep/abcdefghijklmnopqrstu", toJSON: () => ({ keys: { p256dh: "P".repeat(30), auth: "A".repeat(15) } }), unsubscribe: async () => ((sub = null), true) }
      : null;
    const pushManager = {
      getSubscription: async () => sub,
      subscribe: async () => {
        sub = { endpoint: "https://push.esempio.test/ep/nuovo-telefono-123456", toJSON: () => ({ keys: { p256dh: "P".repeat(30), auth: "A".repeat(15) } }), unsubscribe: async () => ((sub = null), true) };
        return sub;
      },
    };
    const reg = { pushManager };
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register: async () => reg, getRegistration: async () => reg, ready: Promise.resolve(reg) },
    });
    class N {
      static permission = p.permesso ?? "default";
      static requestPermission = async () => ((N.permission = p.rifiuta ? "denied" : "granted"), N.permission);
    }
    w.Notification = N;
  }, { push: true, permesso: "default", home: false, ios: false, iscritto: false, rifiuta: false, ...o });
}

