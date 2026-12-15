import { Icon } from "@/components/icon";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLanguage } from "@/hooks/use-language";
import { t } from "@/lib/language";
import { useSwipeToDismiss } from "@/hooks/use-swipe-to-dismiss";
import {
  Sheet,
  SheetContent,
  SheetClose,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

export function ResponsiveSheet({
  open,
  onOpenChange,
  id,
  title,
  beforeTitle,
  children,
  footer,
  back,
  headerAction,
  returnFocus,
  restoreFocus = true,
  swipeToClose = false,
  onEscapeKeyDown,
  description,
  closeLabel,
  titleAfter,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  id: string;
  title: string;
  beforeTitle?: ReactNode;
  children: ReactNode;
  footer: ReactNode;
  back?: ReactNode;
  headerAction?: ReactNode;
  returnFocus?: HTMLElement | null;
  restoreFocus?: boolean;
  swipeToClose?: boolean;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  /** Screen-reader description; the dish and order sheets have their own defaults. */
  description?: string;
  /** Adds a round close button in the top corner, as on the dish sheet. */
  closeLabel?: string;
  /** Inline control placed right after the title text, e.g. an info button. */
  titleAfter?: ReactNode;
}) {
  useLanguage();
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null);
  useSwipeToDismiss(sheet, body, open && swipeToClose, onOpenChange);
  useEffect(() => {
    if (open) {
      heading.current?.focus({ preventScroll: true });
      if (body.current) body.current.scrollTop = 0;
    }
  }, [open, title]);
  const titleNode = (
    <SheetTitle
      id={id === "order-sheet" ? "order-title" : "sheet-title"}
      ref={heading}
      tabIndex={-1}
    >
      {title}
    </SheetTitle>
  );
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        ref={setSheet}
        id={id}
        className={`dish-sheet ${id === "order-sheet" ? "order-sheet" : ""}`}
        side="bottom"
        showCloseButton={false}
        onEscapeKeyDown={onEscapeKeyDown}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          heading.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (!restoreFocus) return;
          const target =
            returnFocus?.isConnected &&
            returnFocus.getClientRects().length &&
            getComputedStyle(returnFocus).visibility !== "hidden"
              ? returnFocus
              : [
                  ...document.querySelectorAll<HTMLElement>(
                    ".grid>article:not([hidden]) .product-open",
                  ),
                ].find((node) => node.getClientRects().length) ||
                document.querySelector<HTMLElement>(
                  ".site-nav a[aria-current]",
                );
          target?.focus({ preventScroll: true });
        }}
      >
        {id === "dish-sheet" && (
          <SheetClose className="sheet-close dish-photo-close" aria-label={t("Закрыть блюдо", "Close dish")}>
            <Icon src="icons/close.svg" />
          </SheetClose>
        )}
        {closeLabel && (
          <SheetClose className="sheet-close" aria-label={closeLabel}>
            <Icon src="icons/close.svg" />
          </SheetClose>
        )}
        {back && <div className="sheet-top">{back}{headerAction}</div>}
        <div
          className={`sheet-body ${id === "order-sheet" ? "order-content" : ""}`}
          ref={body}
        >
          {beforeTitle}
          {titleAfter ? <div className="sheet-title-row">{titleNode}{titleAfter}</div> : titleNode}
          {!back && headerAction}
          <SheetDescription className="sr-only">
            {description ??
              (id === "dish-sheet"
                ? t("Выбор варианта, количества и пожеланий к блюду.", "Choose an option, quantity and requests for the dish.")
                : t("Состав заказа, адрес и оплата.", "Order contents, address and payment."))}{" "}
            {t("Закрыть можно клавишей Escape или нажатием вне панели.", "Press Escape or click outside the panel to close.")}
          </SheetDescription>
          {children}
        </div>
        {footer}
      </SheetContent>
    </Sheet>
  );
}
