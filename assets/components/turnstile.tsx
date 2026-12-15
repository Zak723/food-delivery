import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Button } from "./ui/button";
import { useLanguage } from "@/hooks/use-language";
import { currentLanguage, t } from "@/lib/language";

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
    const fail = () => { clearTimeout(timer); script.remove(); loading = null; reject(new Error(t("Проверка безопасности недоступна. Проверьте соединение и попробуйте ещё раз.", "The security check is unavailable. Check your connection and try again."))); };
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
  const suffix = code && /^\d{6}$/.test(code) ? ` (${t("код", "code")} ${code})` : "";
  if (code === "110200") return t("Этот адрес сайта не разрешён в настройках проверки безопасности. Сообщите нам об ошибке", "This site address is not allowed in the security check settings. Please let us know about the error") + suffix + ".";
  if (["110100", "110110", "400020", "400021", "400070"].includes(code ?? ""))
    return t("Ошибка настройки проверки безопасности. Сообщите нам об ошибке", "The security check is set up incorrectly. Please let us know about the error") + suffix + ".";
  if (code === "200100") return t("Проверьте автоматическую дату и время на устройстве, затем обновите страницу", "Check that date and time are set automatically on your device, then refresh the page") + suffix + ".";
  if (code === "200500") return t("Не удалось загрузить проверку Cloudflare. Проверьте, не блокирует ли её браузер или сеть, и повторите проверку", "The Cloudflare check could not be loaded. Make sure your browser or network is not blocking it and repeat the check") + suffix + ".";
  if (code === "110600" || code === "110620") return t("Время проверки истекло. Проверьте дату и время на устройстве и повторите проверку", "The check timed out. Check the date and time on your device and repeat the check") + suffix + ".";
  if (code === "110500") return t("Браузер не поддерживает проверку. Откройте сайт в актуальном Safari или Chrome", "Your browser does not support the check. Open the site in an up-to-date Safari or Chrome") + suffix + ".";
  return t("Не удалось пройти проверку", "The check was not passed") + suffix + t(". Повторите её. Если ошибка сохраняется, откройте сайт в Safari или Chrome и попробуйте другую сеть без VPN.", ". Please repeat it. If the error persists, open the site in Safari or Chrome and try another network without a VPN.");
}
export interface TurnstileHandle { token(): string; reset(): void; focus(): void }
export function Turnstile({ ref }: { ref: Ref<TurnstileHandle> }) {
  useLanguage();
  const section = useRef<HTMLElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: TurnstileApi; id: string } | null>(null);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(t("Загружаем проверку безопасности…", "Loading the security check…"));
  const [error, setError] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [requested, setRequested] = useState(false);
  const visible = error || interactive || requested;
  useImperativeHandle(ref, () => ({
    token() { try { return widget.current?.api.getResponse(widget.current.id) ?? ""; } catch { return ""; } },
    reset() {
      setError(false); setInteractive(false); setRequested(false);
      setNotice(t("Обновляем проверку безопасности…", "Refreshing the security check…"));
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
    setNotice(t("Загружаем проверку безопасности…", "Loading the security check…"));
    async function render() {
      try {
        const response = await fetch("/api/order-config", { signal: controller.signal, cache: "no-store" });
        const config = await response.json();
        if (!response.ok || typeof config.siteKey !== "string" || !config.siteKey)
          throw new Error(t(typeof config.message === "string" ? config.message : "Проверка безопасности недоступна.", "The security check is unavailable."));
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
          language: currentLanguage(), retry: "auto", "retry-interval": 8000, "response-field": false,
          callback: () => { if (!disposed) { setError(false); setInteractive(false); setRequested(false); setNotice(t("Проверка пройдена.", "Check passed.")); } },
          "before-interactive-callback": () => {
            if (!disposed) { setInteractive(true); setError(false); setNotice(t("Пройдите проверку безопасности.", "Complete the security check.")); }
          },
          "after-interactive-callback": () => {
            if (!disposed) { setInteractive(false); setRequested(false); setNotice(t("Завершаем проверку безопасности…", "Finishing the security check…")); }
          },
          "error-callback": failed, "timeout-callback": () => failed("110620"),
          "expired-callback": () => { if (!disposed) { setError(false); setInteractive(false); setRequested(false); setNotice(t("Обновляем проверку безопасности…", "Refreshing the security check…")); } },
        });
        widget.current = { api, id };
      } catch (reason) {
        if (!disposed) { setError(true); setNotice(reason instanceof Error && reason.name !== "AbortError" ? reason.message : t("Проверка безопасности недоступна. Попробуйте ещё раз.", "The security check is unavailable. Please try again.")); }
      }
    }
    void render();
    return () => {
      disposed = true; clearTimeout(timeout); controller.abort();
      if (widget.current) { widget.current.api.remove(widget.current.id); widget.current = null; }
    };
  }, [version]);
  return <section className="checkout-security" data-visible={visible} aria-label={t("Проверка безопасности", "Security check")} tabIndex={-1} ref={section}>
    <div ref={container} />
    <p className={visible ? error ? "checkout-error" : "checkout-hint" : "sr-only"} role={error ? "alert" : "status"}>{notice}</p>
    {error && <Button type="button" variant="outline" onClick={() => setVersion(v => v + 1)}>{t("Повторить проверку", "Repeat the check")}</Button>}
  </section>;
}
