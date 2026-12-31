/**
 * Five-step orientation progress indicator anchored beneath the chat header.
 *
 * @param {object} props
 * @param {number} props.currentStepNumber
 * @param {boolean} props.isCompleted
 * @param {typeof import('../i18n/translations.js').translations.it} props.t
 */
export default function ProgressBar({ currentStepNumber, isCompleted, t }) {
  const totalSteps = t.steps.length;
  const currentStep = isCompleted
    ? totalSteps
    : Math.min(Math.max(currentStepNumber, 1), totalSteps);

  const activeStepMeta = t.steps[currentStep - 1];

  return (
    <div
      className="shrink-0 bg-[#F5EFE6] border-b border-[#E3D8C8] px-4 sm:px-6 py-2.5 select-none"
      role="progressbar"
      aria-label={t.progressAriaLabel}
      aria-valuemin={1}
      aria-valuemax={totalSteps}
      aria-valuenow={currentStep}
    >
      <div className="flex items-center justify-between gap-2 text-xs mb-2">
        {isCompleted ? (
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1B4332]">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-[#2D6A4F]"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                clipRule="evenodd"
              />
            </svg>
            {t.progressCompleted}
          </span>
        ) : (
          <span className="text-stone-600 truncate">
            <strong className="font-semibold text-[#1B4332]">
              {t.progressStep(currentStep, totalSteps)}
            </strong>
            <span className="mx-1.5 text-stone-400">·</span>
            <span className="text-[#9E3518] font-medium">
              {activeStepMeta.title}
            </span>
          </span>
        )}

        <span className="text-[11px] font-medium text-stone-500 shrink-0">
          {isCompleted
            ? "100%"
            : `${Math.round(((currentStep - 1) / totalSteps) * 100)}%`}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {t.steps.map((step, idx) => {
          const stepNumber = idx + 1;
          const isStepDone = isCompleted || stepNumber < currentStep;
          const isStepActive = !isCompleted && stepNumber === currentStep;

          return (
            <div key={step.shortLabel} className="space-y-1">
              <div
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  isStepDone
                    ? "bg-[#2D6A4F]"
                    : isStepActive
                      ? "bg-[#C85A32]"
                      : "bg-[#DDD2C0]"
                }`}
              />
              <p
                className={`text-[10px] sm:text-[11px] text-center truncate transition-colors ${
                  isStepDone
                    ? "font-medium text-[#1B4332]"
                    : isStepActive
                      ? "font-semibold text-[#C85A32]"
                      : "text-stone-400"
                }`}
              >
                {step.shortLabel}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
