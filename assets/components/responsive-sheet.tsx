import { useEffect, useRef, useState, type ReactNode } from "react";
import { iconPath } from "@/lib/menu";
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
}) {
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
                    ".grid>article:not([hidden])",
                  ),
                ].find((node) => node.getClientRects().length) ||
                document.querySelector<HTMLElement>(
                  ".site-nav a[aria-current]",
                );
          target?.focus({ preventScroll: true });
        }}
      >
        {id === "dish-sheet" && (
          <SheetClose className="sheet-close dish-photo-close" aria-label="Закрыть блюдо">
            <img src={iconPath("icons/close.svg")} alt="" width={20} height={20} />
          </SheetClose>
        )}
        {back && <div className="sheet-top">{back}{headerAction}</div>}
        <div
          className={`sheet-body ${id === "order-sheet" ? "order-content" : ""}`}
          ref={body}
        >
          {beforeTitle}
          <SheetTitle
            id={id === "order-sheet" ? "order-title" : "sheet-title"}
            ref={heading}
            tabIndex={-1}
          >
            {title}
          </SheetTitle>
          {!back && headerAction}
          <SheetDescription className="sr-only">
            {id === "dish-sheet"
              ? "Выбор варианта, количества и пожеланий к блюду."
              : "Состав заказа, адрес и оплата."}{" "}
            Закрыть можно клавишей Escape или нажатием вне панели.
          </SheetDescription>
          {children}
        </div>
        {footer}
      </SheetContent>
    </Sheet>
  );
}
