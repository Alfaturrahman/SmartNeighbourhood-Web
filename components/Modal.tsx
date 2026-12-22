import { ReactNode, useEffect, useRef } from 'react';

interface ModalProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  description?: string;
}

export default function Modal({ isOpen, title, onClose, children, size = 'md', description }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]'));
      if (!focusable.length) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === focusable[0] || document.activeElement === dialogRef.current)) { event.preventDefault(); focusable[focusable.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) { event.preventDefault(); focusable[0].focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previous?.focus(); };
  }, [isOpen]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  };
  const headerDescription = description ?? (/Tambah|Edit|Buat|Catat|Ajukan|Pembayaran|Kirim|Jawab|Reset|Sampaikan/i.test(title) ? 'Lengkapi data dengan teliti sebelum menyimpan.' : undefined);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`form-dialog bg-white rounded-2xl shadow-2xl w-full mx-4 max-h-[90vh] overflow-y-auto ${sizeClasses[size]} border border-[#e2e9e1] animate-in fade-in zoom-in-95 duration-200`}>
        {/* Header */}
        <div className="form-dialog-header flex items-start justify-between gap-4 px-6 py-5 border-b border-[#e2e9e1]">
          <div><p className="text-[10px] font-bold tracking-[.16em] text-[#7a947f] mb-1">LAYANAN RT</p><h2 className="text-lg font-bold text-[#225c45]">{title}</h2>{headerDescription && <p className="mt-1 text-sm text-[#718076] leading-5">{headerDescription}</p>}</div>
          <button
            onClick={onClose}
            type="button"
            aria-label="Tutup dialog"
            className="text-gray-400 hover:text-[#225c45] transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4">
          {children}
        </div>
      </div>
    </div>
  );
}
