import { useState } from "react";
import { Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { applyTheme, currentTheme, themes, type ThemeId } from "@/lib/theme";

function Swatch({ colors }: { colors: readonly [string, string] }) {
  return (
    <span className="theme-swatch" aria-hidden="true">
      <i style={{ background: colors[0] }} />
      <i style={{ background: colors[1] }} />
    </span>
  );
}

export function ThemeSwitcher() {
  const [theme, setTheme] = useState<ThemeId>(currentTheme);
  const [open, setOpen] = useState(false);
  const active = themes.find((item) => item.id === theme) ?? themes[0];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="theme-trigger"
          aria-label={`Тема оформления: ${active.name}`}
          title="Тема оформления"
        >
          <Swatch colors={active.swatch} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="theme-menu">
        <p className="theme-menu-title" id="theme-menu-title">Тема оформления</p>
        <div className="theme-options" role="group" aria-labelledby="theme-menu-title">
          {themes.map((item) => (
            <button
              key={item.id}
              type="button"
              className="theme-option"
              aria-pressed={item.id === theme}
              onClick={() => {
                applyTheme(item.id);
                setTheme(item.id);
                setOpen(false);
              }}
            >
              <Swatch colors={item.swatch} />
              <span>{item.name}</span>
              {item.id === theme && <Check className="theme-option-check" size={18} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
