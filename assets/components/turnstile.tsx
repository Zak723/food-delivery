import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Button } from "./ui/button";

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  getResponse(id: string): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global { interface Window { turnstile?: TurnstileApi } }
let loading: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    let timer: ReturnType<typeof setTimeout>;
    const fail = () => { clearTimeout(timer); script.remove(); loading = null; reject(new Error("Проверка безопасности недоступна. Проверьте соединение и попробуйте ещё раз.")); };
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => { clearTimeout(timer); if (window.turnstile) resolve(window.turnstile); else fail(); };
    script.onerror = fail;
    timer = setTimeout(fail, 15_000);
    document.head.append(script);
  });
  return loading;
}
function failureNotice(code?: string): string {
  const suffix = code && /^\d{6}$/.test(code) ? ` (код ${code})` : "";
  if (code === "110200") return "Этот адрес сайта не разрешён в настройках проверки безопасности. Сообщите нам об ошибке" + suffix + ".";
  if (["110100", "110110", "400020", "400021", "400070"].includes(code ?? ""))
    return "Ошибка настройки проверки безопасности. Сообщите нам об ошибке" + suffix + ".";
  if (code === "200100") return "Проверьте автоматическую дату и время на устройстве, затем обновите страницу" + suffix + ".";
  if (code === "200500") return "Не удалось загрузить проверку Cloudflare. Проверьте, не блокирует ли её браузер или сеть, и повторите проверку" + suffix + ".";
  if (code === "110600" || code === "110620") return "Время проверки истекло. Проверьте дату и время на устройстве и повторите проверку" + suffix + ".";
  if (code === "110500") return "Браузер не поддерживает проверку. Откройте сайт в актуальном Safari или Chrome" + suffix + ".";
  return "Не удалось пройти проверку" + suffix + ". Повторите её. Если ошибка сохраняется, откройте сайт в Safari или Chrome и попробуйте другую сеть без VPN.";
}
export interface TurnstileHandle { token(): string; reset(): void; focus(): void }
export function Turnstile({ ref }: { ref: Ref<TurnstileHandle> }) {
  const section = useRef<HTMLElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: TurnstileApi; id: string } | null>(null);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState("Загружаем проверку безопасности…");
  const [error, setError] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [requested, setRequested] = useState(false);
  const visible = error || interactive || requested;
  useImperativeHandle(ref, () => ({
    token() { try { return widget.current?.api.getResponse(widget.current.id) ?? ""; } catch { return ""; } },
    reset() {
      setError(false); setInteractive(false); setRequested(false);
      setNotice("Обновляем проверку безопасности…");
      widget.current?.api.reset(widget.current.id);
    },
    focus() {
      setRequested(true);
      requestAnimationFrame(() => { section.current?.focus({ preventScroll: true }); section.current?.scrollIntoView({ block: "center", behavior: "instant" }); });
    },
  }), []);
  useEffect(() => {
    let disposed = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    setError(false);
    setInteractive(false);
    setRequested(false);
    setNotice("Загружаем проверку безопасности…");
    async function render() {
      try {
        const response = await fetch("/api/order-config", { signal: controller.signal, cache: "no-store" });
        const config = await response.json();
        if (!response.ok || typeof config.siteKey !== "string" || !config.siteKey)
          throw new Error(typeof config.message === "string" ? config.message : "Проверка безопасности недоступна.");
        clearTimeout(timeout);
        const api = await loadTurnstile();
        if (disposed || !container.current) return;
        const failed = (code?: string) => {
          if (!disposed) { setError(true); setInteractive(false); setNotice(failureNotice(code)); }
          return true;
        };
        const id = api.render(container.current, {
          sitekey: config.siteKey, action: "checkout", theme: "light",
          appearance: "interaction-only",
          size: section.current!.clientWidth < 300 ? "compact" : "flexible",
          language: "ru", retry: "auto", "retry-interval": 8000, "response-field": false,
          callback: () => { if (!disposed) { setError(false); setInteractive(false); setRequested(false); setNotice("Проверка пройдена."); } },
          "before-interactive-callback": () => {
            if (!disposed) { setInteractive(true); setError(false); setNotice("Пройдите проверку безопасности."); }
          },
          "after-interactive-callback": () => {
            if (!disposed) { setInteractive(false); setRequested(false); setNotice("Завершаем проверку безопасности…"); }
          },
          "error-callback": failed, "timeout-callback": () => failed("110620"),
          "expired-callback": () => { if (!disposed) { setError(false); setInteractive(false); setRequested(false); setNotice("Обновляем проверку безопасности…"); } },
        });
        widget.current = { api, id };
      } catch (reason) {
        if (!disposed) { setError(true); setNotice(reason instanceof Error && reason.name !== "AbortError" ? reason.message : "Проверка безопасности недоступна. Попробуйте ещё раз."); }
      }
    }
    void render();
    return () => {
      disposed = true; clearTimeout(timeout); controller.abort();
      if (widget.current) { widget.current.api.remove(widget.current.id); widget.current = null; }
    };
  }, [version]);
  return <section className="checkout-security" data-visible={visible} aria-label="Проверка безопасности" tabIndex={-1} ref={section}>
    <div ref={container} />
    <p className={visible ? error ? "checkout-error" : "checkout-hint" : "sr-only"} role={error ? "alert" : "status"}>{notice}</p>
    {error && <Button type="button" variant="outline" onClick={() => setVersion(v => v + 1)}>Повторить проверку</Button>}
  </section>;
}
