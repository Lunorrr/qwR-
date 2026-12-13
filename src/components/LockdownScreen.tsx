import { ShieldAlert } from 'lucide-react';

interface LockdownScreenProps {
  title: string;
  message: string;
}

export function LockdownScreen({
  title,
  message,
}: LockdownScreenProps) {
  return (
    <div
      role="main"
      aria-label="Site Maintenance Lockdown"
      className="lux-ambient-canvas min-h-screen w-full text-[var(--lux-text)] flex flex-col items-center justify-center p-6"
    >
      <div className="lux-card w-full max-w-[460px] rounded-2xl p-7 flex flex-col items-center text-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-[var(--lux-accent-soft)] border border-[var(--lux-border)] flex items-center justify-center">
          <ShieldAlert className="w-5 h-5 lux-accent-text" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--lux-text)]">
            {title}
          </h1>
          <p className="text-sm text-[var(--lux-muted)] leading-relaxed">
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}
