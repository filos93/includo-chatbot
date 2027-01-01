/**
 * Circular brand emblem displayed next to assistant messages, typing status, and modals.
 *
 * @param {{ size?: 'sm' | 'md' }} props
 */
export default function IncludoAvatar({ size = 'md' }) {
  const dimensions = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  return (
    <div
      className={`${dimensions} shrink-0 rounded-full bg-gradient-to-br from-[#C85A32] to-[#A84320] text-[#FFFDF9] flex items-center justify-center shadow-sm ring-2 ring-[#E8DDD0]`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={iconSize}
      >
        <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
      </svg>
    </div>
  );
}
