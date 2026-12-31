/**
 * Visual card displaying a single recommended IncluDO course.
 *
 * @param {object} props
 * @param {import('../utils/messageParser.js').RecommendedCourse} props.course
 * @param {number} props.index
 * @param {typeof import('../i18n/translations.js').translations.it} props.t
 */
export default function CourseCard({ course, index, t }) {
  const isRemote = /remoto|remote|online/i.test(course.modality);
  const modalityLabel = isRemote ? t.remoteLabel : t.inPersonLabel;

  return (
    <div className="bg-[#FFFDF9] border border-[#DFD3C1] rounded-2xl p-4 sm:p-5 shadow-md space-y-3.5 transition hover:border-[#C85A32]/60">
      <div className="space-y-1.5">
        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#C85A32]">
          {t.recommendedTag(index + 1)}
        </span>
        <h3 className="text-base sm:text-lg font-bold text-[#1B4332] leading-snug">
          {course.title}
        </h3>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E3F1EA] text-[#1B4332] border border-[#BBDAC9]">
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-3.5 h-3.5 text-[#2D6A4F]"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
              clipRule="evenodd"
            />
          </svg>
          {t.freeBadge}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
            isRemote
              ? "bg-[#EEF4FA] text-[#1E4976] border-[#C8DCF0]"
              : "bg-[#FCEEE8] text-[#9E3518] border-[#F2C7B6]"
          }`}
        >
          {isRemote ? (
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M2 4.25A2.25 2.25 0 0 1 4.25 2h11.5A2.25 2.25 0 0 1 18 4.25v8.5A2.25 2.25 0 0 1 15.75 15h-3.105a3.501 3.501 0 0 0 1.1 1.677A.75.75 0 0 1 13.26 18H6.74a.75.75 0 0 1-.484-1.323A3.501 3.501 0 0 0 7.355 15H4.25A2.25 2.25 0 0 1 2 12.75v-8.5Zm1.5 0a.75.75 0 0 1 .75-.75h11.5a.75.75 0 0 1 .75.75v7.5a.75.75 0 0 1-.75.75H4.25a.75.75 0 0 1-.75-.75v-7.5Z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="m9.69 18.933.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 0 0 .281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 1 0 3 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 0 0 2.273 1.765 11.842 11.842 0 0 0 .976.544l.062.029.018.008.006.003ZM10 11.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5Z"
                clipRule="evenodd"
              />
            </svg>
          )}
          {modalityLabel}
        </span>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-[#F3ECE0] text-stone-700 border border-[#DFD4C2]">
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-3.5 h-3.5 text-stone-500"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 0 0 0-1.5h-3.25V5Z"
              clipRule="evenodd"
            />
          </svg>
          {course.duration}
        </span>
      </div>

      {course.skills.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            {t.skillsHeading}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {course.skills.map((skill) => (
              <span
                key={skill}
                className="text-xs bg-[#FAF6F0] text-[#1B4332] border border-[#E2D7C7] px-2.5 py-1 rounded-lg font-medium"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {course.whyItFits && (
        <div className="bg-[#FAF6F0] border-l-3 border-[#C85A32] rounded-r-xl px-3.5 py-2.5 text-xs sm:text-sm text-stone-700 leading-relaxed">
          <span className="font-semibold text-[#1B4332] block mb-0.5">
            {t.whyItFitsLabel}
          </span>
          {course.whyItFits}
        </div>
      )}
    </div>
  );
}
