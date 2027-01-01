import { useEffect } from 'react';

/**
 * Reusable accessible modal dialog with Escape-key and backdrop dismissal.
 *
 * @param {object} props
 * @param {boolean} props.isOpen
 * @param {() => void} props.onClose
 * @param {string} props.titleId
 * @param {string} [props.maxWidthClass='max-w-md']
 * @param {import('react').ReactNode} props.children
 */
export default function Modal({
  isOpen,
  onClose,
  titleId,
  maxWidthClass = 'max-w-md',
  children,
}) {
  useEffect(() => {
    if (!isOpen) return;

    /** @param {KeyboardEvent} event */
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full ${maxWidthClass} bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
