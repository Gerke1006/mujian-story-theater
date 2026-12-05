import { useEffect, useId, useRef, type ReactNode } from "react";
const icons: Record<string, ReactNode> = {
  book: (
    <>
      <path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14" />
    </>
  ),
  stack: (
    <>
      <path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5" />
    </>
  ),
  pen: (
    <>
      <path d="m4 20 4-1L20 7l-4-4L4 15zM14 5l5 5" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h7m4 0h5M4 17h3m4 0h9" />
      <circle cx="13" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  play: <path d="m8 4 12 8-12 8z" fill="currentColor" stroke="none" />,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  right: <path d="m9 5 7 7-7 7" />,
  left: <path d="m15 5-7 7 7 7" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  bag: (
    <>
      <path d="M4 8h16l1 13H3zM8 9V6a4 4 0 0 1 8 0v3" />
    </>
  ),
  people: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  save: <path d="M5 3h14v18l-7-4-7 4z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  ticket: (
    <>
      <path d="M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM15 6v2m0 3v2m0 3v2" />
    </>
  ),
  plus: <path d="M12 4v16M4 12h16" />,
  send: (
    <>
      <path d="m3 11 18-8-6 18-4-7zM11 14 21 3" />
    </>
  ),
  pin: (
    <>
      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z" />
      <circle cx="12" cy="10" r="2" />
    </>
  ),
  history: (
    <>
      <path d="M4 5v5h5M4 10a8 8 0 1 1 1 8M12 7v6l3 1" />
    </>
  ),
  spark: <path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />,
  film: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M6 4v16M18 4v16M2 9h4m-4 6h4m12-6h4m-4 6h4" />
    </>
  ),
};
export function I({ n, size = 18 }: { n: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[n]}
    </svg>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const id = useId(),
    ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={"modal " + (wide ? "wide" : "")}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-in">
        <div className="dialog-head">
          <h2 id={id}>{title}</h2>
          <button className="icon" onClick={close} aria-label="关闭">
            <I n="x" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
