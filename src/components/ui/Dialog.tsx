import { useId, useRef } from "react";
import { X } from "lucide-react";

type Props = {
  trigger: React.ReactNode;
  title: string;
  children: React.ReactNode;
  className: string;
};

export function Dialog({ trigger, title, children, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      <button className={className} aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        {trigger}
      </button>
      <dialog ref={ref} aria-labelledby={id} onClick={e => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}>
        <div className="p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id={id}>{title}</h2>
            <button aria-label="Close" className="close" onClick={() => ref.current?.close()}><X /></button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
