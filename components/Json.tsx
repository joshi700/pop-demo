export default function Json({ value, className = "" }: { value: unknown; className?: string }) {
  return (
    <pre
      className={`overflow-auto rounded-md bg-stone-950 p-3 font-mono text-[11px] leading-relaxed text-stone-100 ${className}`}
    >
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}
