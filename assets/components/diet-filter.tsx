import { useRef, useState, useSyncExternalStore } from "react";
import { Check } from "lucide-react";
import { Icon } from "@/components/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { diets, type DietId } from "@/lib/diet";
import { ResponsiveSheet } from "./responsive-sheet";

type Props = {
  selected: ReadonlySet<DietId>;
  onToggle: (id: DietId) => void;
  onReset: () => void;
};

// Same breakpoint as the icon-only filter button in categories.css.
const PHONE = "(max-width: 600px)";
function usePhone() {
  return useSyncExternalStore(
    (notify) => {
      const query = matchMedia(PHONE);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => matchMedia(PHONE).matches,
  );
}

const dishWord = (n: number) => {
  const tens = n % 100, ones = n % 10;
  if (tens >= 11 && tens <= 14) return "блюд";
  return ones === 1 ? "блюдо" : ones >= 2 && ones <= 4 ? "блюда" : "блюд";
};

function DietOptions({ selected, onToggle, labelledBy }: Omit<Props, "onReset"> & { labelledBy: string }) {
  return (
    <div className="diet-options" role="group" aria-labelledby={labelledBy}>
      {diets.map((diet) => {
        const on = selected.has(diet.id);
        return (
          <button
            key={diet.id}
            type="button"
            className="diet-option"
            aria-pressed={on}
            aria-describedby={`${labelledBy}-hint-${diet.id}`}
            onClick={() => onToggle(diet.id)}
          >
            <span className="diet-check" aria-hidden="true">
              {on && <Check size={16} strokeWidth={2.5} />}
            </span>
            <span className="diet-option-text">
              <span className="diet-option-name">
                {diet.name}
                {diet.preliminary && <span className="diet-preliminary">предварительно</span>}
              </span>
              <span className="diet-option-hint" id={`${labelledBy}-hint-${diet.id}`}>{diet.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const note = "Отметки подобраны по типичному составу блюд. «Без лактозы» и «без глютена» ещё уточняются у повара: при аллергии спросите при заказе.";

/** (i) after the title: the note opens on tap, click or Enter/Space; Escape closes it. */
function DietInfo() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="diet-info" aria-label="Как подобраны отметки">
          <Icon src="icons/info.svg" size={18} />
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" collisionPadding={16} className="diet-info-tip" role="note">
        {note}
      </PopoverContent>
    </Popover>
  );
}

/**
 * "Фильтры" button next to the catalog search. Filters apply immediately.
 * Wide screens: popover under the button. Phones: bottom sheet like the dish card.
 */
export function DietFilter({
  selected,
  disabled,
  resultCount,
  onToggle,
  onReset,
}: Props & { disabled: boolean; resultCount: number }) {
  const phone = usePhone();
  const [sheetOpen, setSheetOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const count = selected.size;
  const button = (
    <button
      ref={trigger}
      type="button"
      className="diet-trigger"
      disabled={disabled}
      aria-label={count ? `Фильтры, выбрано: ${count}` : "Фильтры"}
      aria-haspopup="dialog"
      data-active={count > 0 || undefined}
      data-state={phone && sheetOpen ? "open" : undefined}
      onClick={phone ? () => setSheetOpen(true) : undefined}
    >
      <Icon src="icons/sliders-horizontal.svg" />
      <span className="diet-trigger-label">Фильтры</span>
      {count > 0 && <span className="diet-trigger-count" aria-hidden="true">{count}</span>}
    </button>
  );

  if (phone) {
    return (
      <>
        {button}
        <ResponsiveSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          id="diet-sheet"
          title="Подобрать блюда"
          description="Фильтры по составу блюд, применяются сразу."
          closeLabel="Закрыть фильтры"
          returnFocus={trigger.current}
          swipeToClose
          titleAfter={<DietInfo />}
          footer={
            <div className="sheet-footer diet-sheet-footer">
              <button type="button" className="diet-sheet-reset" disabled={!count} onClick={onReset}>
                Сбросить
              </button>
              <button
                type="button"
                className="sheet-add diet-sheet-show"
                disabled={!resultCount}
                onClick={() => setSheetOpen(false)}
              >
                {resultCount ? `Показать ${resultCount} ${dishWord(resultCount)}` : "Нет подходящих блюд"}
              </button>
            </div>
          }
        >
          <DietOptions selected={selected} onToggle={onToggle} labelledBy="sheet-title" />
        </ResponsiveSheet>
      </>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align="end" className="diet-menu" aria-labelledby="diet-menu-title">
        <div className="diet-menu-head">
          <div className="diet-menu-heading">
            <p className="diet-menu-title" id="diet-menu-title">Подобрать блюда</p>
            <DietInfo />
          </div>
          {count > 0 && (
            <button type="button" className="diet-reset" onClick={onReset}>Сбросить</button>
          )}
        </div>
        <DietOptions selected={selected} onToggle={onToggle} labelledBy="diet-menu-title" />
      </PopoverContent>
    </Popover>
  );
}
