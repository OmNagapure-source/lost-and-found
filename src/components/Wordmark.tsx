interface WordmarkProps {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Wordmark({ tone = 'dark', size = 'md', className = '' }: WordmarkProps) {
  const isLight = tone === 'light';
  const topSize =
    size === 'lg' ? 'text-[28px] leading-[1.02]' : size === 'sm' ? 'text-[15px] leading-[1.02]' : 'text-[20px] leading-[1.02]';
  const ampSize =
    size === 'lg' ? 'text-[18px]' : size === 'sm' ? 'text-[11px]' : 'text-[14px]';

  return (
    <span className={`inline-flex flex-col select-none font-bold tracking-[-0.03em] ${className}`}>
      <span className={`${topSize} ${isLight ? 'text-white' : 'text-steel-700'}`}>
        Lost <span className={`${ampSize} font-semibold ${isLight ? 'text-coral-200' : 'text-coral-600'}`}>&amp;</span>
      </span>
      <span className={`${topSize} ${isLight ? 'text-white' : 'text-ink'}`}>Found</span>
    </span>
  );
}
