import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowUpRight, Info, Loader2 } from 'lucide-react';

export default function TeamAccessModal({
  open,
  onClose,
  reducedMotion = false,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | error | unconfigured | unlocked
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setPassword('');
    setStatus('idle');
    setFeedback('');

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'loading') return;

    const trimmed = password.trim();
    if (!trimmed) {
      setStatus('error');
      setFeedback('Enter your preview password to unlock the storefront.');
      return;
    }

    const endpoint = import.meta.env.VITE_TEAM_ACCESS_ENDPOINT?.trim();
    setStatus('loading');
    setFeedback('');

    if (!endpoint) {
      await new Promise((resolve) => setTimeout(resolve, 480));
      setStatus('unconfigured');
      setFeedback(
        'Team preview auth endpoint is not configured yet. Connect VITE_TEAM_ACCESS_ENDPOINT to verify preview passwords.'
      );
      return;
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });

      if (!res.ok) {
        setStatus('error');
        setFeedback('Invalid preview password. Check your credentials and try again.');
        return;
      }

      const data = await res.json().catch(() => ({}));
      setStatus('unlocked');
      setFeedback('Storefront preview unlocked.');
      if (data?.redirectUrl) {
        window.location.assign(data.redirectUrl);
      }
    } catch {
      setStatus('error');
      setFeedback('Unable to reach preview authentication service.');
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="team-access-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-access-title"
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 px-4 backdrop-blur-md"
        >
          <motion.div
            key="team-access-panel"
            initial={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 18, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.98 }
            }
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[460px] border border-white/15 bg-[#101114] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-8"
          >
            <h2
              id="team-access-title"
              className="font-display text-xl font-bold tracking-[0.02em] text-white sm:text-2xl"
            >
              NOID team access
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              Sign in to open the full storefront preview.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-6">
              <label
                htmlFor={inputId}
                className="block font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-400"
              >
                PREVIEW PASSWORD
              </label>

              <input
                ref={inputRef}
                id={inputId}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (status === 'error') {
                    setStatus('idle');
                    setFeedback('');
                  }
                }}
                disabled={status === 'loading'}
                className="mt-2.5 h-12 w-full border border-[#ff1a1a] bg-[#15171c] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#ff3b3b] focus:outline-none focus:ring-1 focus:ring-[#ff1a1a]"
              />

              {feedback ? (
                <div
                  role={status === 'error' ? 'alert' : 'status'}
                  className={`mt-3 flex items-start gap-2 border px-3 py-2 font-mono text-[11px] leading-relaxed ${
                    status === 'error'
                      ? 'border-[#ff1a1a]/45 bg-[#ff1a1a]/10 text-[#ff8a8a]'
                      : 'border-white/15 bg-white/[0.04] text-zinc-300'
                  }`}
                >
                  {status === 'error' ? (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff4d4d]" aria-hidden="true" />
                  ) : (
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff4d4d]" aria-hidden="true" />
                  )}
                  <div className="space-y-1">
                    <p>{feedback}</p>
                    {status === 'unconfigured' ? (
                      <a
                        href="https://wearenoid.com/index"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#ff4d4d] underline-offset-4 hover:underline"
                      >
                        <span>Visit wearenoid.com/index</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-11 cursor-pointer items-center justify-center border border-white/15 bg-transparent font-mono text-[11px] tracking-[0.18em] text-zinc-300 transition-colors hover:border-white/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff1a1a]"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 bg-[#ff1a1a] px-3 font-mono text-[11px] font-semibold tracking-[0.16em] text-white transition-colors hover:bg-[#ff3333] disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {status === 'loading' ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>VERIFYING</span>
                    </>
                  ) : (
                    <span>UNLOCK STOREFRONT</span>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
