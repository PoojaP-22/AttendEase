export default function ChartPanel({ title, children }) {
  return (
    <section className="glass mt-4 p-4">
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      <div className="mt-3 min-h-56">{children}</div>
    </section>
  );
}
