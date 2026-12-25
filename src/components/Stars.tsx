type StarsProps = {
  marks: number;
  size?: 'sm' | 'md';
};

export default function Stars({ marks, size = 'md' }: StarsProps) {
  const h = size === 'sm' ? 'h-3' : 'h-4';
  const w = size === 'sm' ? 'w-1' : 'w-1.5';
  return (
    <div className="flex items-center gap-0.5" title={`Gunmark: ${marks}/3`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`${w} ${h} rounded-[2px] transition-colors duration-300 ${
            i < marks
              ? 'bg-gradient-to-t from-amber-600 to-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.7)]'
              : 'bg-stone-600/40'
          }`}
        />
      ))}
      <span className="ml-1.5 text-xs font-semibold text-amber-300/90 tabular-nums">{marks}/3</span>
    </div>
  );
}
