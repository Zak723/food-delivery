import { useEffect, useRef, type ReactNode } from "react";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

export function ResponsiveSheet({
  open,
  onOpenChange,
  id,
  title,
  children,
  footer,
  back,
  returnFocus,
  restoreFocus = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  id: string;
  title: string;
  children: ReactNode;
  footer: ReactNode;
  back?: ReactNode;
  returnFocus?: HTMLElement | null;
  restoreFocus?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) {
      heading.current?.focus({ preventScroll: true });
      if (body.current) body.current.scrollTop = 0;
    }
  }, [open, title]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        id={id}
        className={`dish-sheet ${id === "order-sheet" ? "order-sheet" : ""}`}
        side="bottom"
        showCloseButton={false}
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
        {back && <div className="sheet-top">{back}</div>}
        <div
          className={`sheet-body ${id === "order-sheet" ? "order-content" : ""}`}
          ref={body}
        >
          <SheetTitle
            id={id === "order-sheet" ? "order-title" : "sheet-title"}
            ref={heading}
            tabIndex={-1}
          >
            {title}
          </SheetTitle>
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
