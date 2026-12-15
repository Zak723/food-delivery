import { useLanguage } from "@/hooks/use-language";
import { applyLanguage, languages, t } from "@/lib/language";

export function LanguageSwitcher() {
  const language = useLanguage();
  return (
    <div
      className="language-switcher"
      role="group"
      aria-label={t("Язык сайта", "Site language")}
    >
      {languages.map((item) => (
        <button
          key={item.id}
          type="button"
          lang={item.id}
          aria-label={`${item.label}, ${item.name}`}
          aria-pressed={item.id === language}
          onClick={() => applyLanguage(item.id)}
        >
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
}
