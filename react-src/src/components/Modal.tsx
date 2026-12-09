import { useEffect, useId, useRef, type ReactNode } from 'react';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

// 開著的彈窗（後開的在最後）。彈窗上再開彈窗時，只有最上層回應 Esc／Tab
const openDialogs: HTMLElement[] = [];

/**
 * 對話框：role=dialog、開啟時把焦點移進去並在 Tab 時循環、關閉後還原焦點。
 * autoFocusFirst：預設聚焦第一個可聚焦元件；設為 false 時只聚焦彈窗本身。
 * 有傳 onClose 才支援 Esc；資料衝突這類必須二選一的對話框不傳，避免誤觸等同於某個選項。
 * closeOnBackdrop：點彈窗外（暗色背景）也呼叫 onClose；預設不開，避免輸入到一半誤觸而遺失。
 * 不顯示標題時傳 ariaLabel（供螢幕閱讀器），不傳 title。
 */
export function Modal({
  title,
  ariaLabel,
  children,
  actions,
  onClose,
  closeOnBackdrop = false,
  wide = false,
  autoFocusFirst = true,
}: {
  title?: string;
  ariaLabel?: string;
  children: ReactNode;
  actions: ReactNode;
  onClose?: () => void;
  closeOnBackdrop?: boolean;
  /** 內容是表格等較寬的東西時加寬彈窗 */
  wide?: boolean;
  autoFocusFirst?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusables = () => Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.hasAttribute('disabled'));
    ((autoFocusFirst ? focusables()[0] : null) ?? dialog).focus();
    openDialogs.push(dialog);

    const onKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== dialog) return;
      if (event.key === 'Escape' && onCloseRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openDialogs.splice(openDialogs.indexOf(dialog), 1);
      previous?.focus?.();
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      // 只在背景本身按下時關閉；在彈窗內按下後拖曳到外面放開不算
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onCloseRef.current?.();
      }}
    >
      <div
        className={wide ? 'modal modal-wide' : 'modal'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        tabIndex={-1}
        ref={dialogRef}
      >
        {title ? <h2 id={titleId}>{title}</h2> : null}
        <div>{children}</div>
        <div className="control-row">{actions}</div>
      </div>
    </div>
  );
}
