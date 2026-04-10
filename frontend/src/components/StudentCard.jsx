import { useRef } from "react";
import { CheckCircle2, CircleOff, Clock3, ShieldCheck } from "lucide-react";

const options = [
  { key: "Present", label: "Present", Icon: CheckCircle2, selectedClass: "from-emerald-300 to-green-400" },
  { key: "Absent", label: "Absent", Icon: CircleOff, selectedClass: "from-rose-300 to-red-400" },
  { key: "Late", label: "Late", Icon: Clock3, selectedClass: "from-amber-200 to-orange-300" },
  { key: "Excused", label: "Excused", Icon: ShieldCheck, selectedClass: "from-sky-300 to-teal-300" },
];

export default function StudentCard({ student, value, onMark, alreadySubmitted }) {
  const startX = useRef(0);

  const onPointerDown = (event) => {
    startX.current = event.clientX;
  };

  const onPointerUp = (event) => {
    const deltaX = event.clientX - startX.current;
    if (deltaX > 70) onMark("Present");
    if (deltaX < -70) onMark("Absent");
  };

  return (
    <article className="glass card-hover flex flex-col gap-3 border-slate-200 bg-white/92 p-4 shadow-sm" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-slate-800">{student.name}</h3>
          <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">{student.student_id}</span>
        </div>
        <p className="mt-1 text-sm text-slate-600">{student.village || "Village not listed"}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4" role="group" aria-label={`Attendance for ${student.name}`}>
        {options.map((option) => {
          const Icon = option.Icon;
          const isActive = value === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => onMark(option.key)}
              className={`ripple-press min-h-10 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm transition duration-200 ease-in-out ${
                isActive
                  ? `bg-linear-to-br ${option.selectedClass} border-transparent text-slate-900 shadow-md`
                  : "border-slate-200 bg-white text-slate-600"
              } ${
                isActive ? "ring-2 ring-slate-300/70" : "hover:border-slate-300 hover:bg-slate-50"
              }`}
              aria-label={`${student.name} ${option.key}`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon size={12} aria-hidden />
                {option.label}
              </span>
            </button>
          );
        })}
      </div>
    </article>
  );
}
