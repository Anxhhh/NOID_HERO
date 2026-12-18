import { useId, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { submitWaitlistEmail, validateEmail } from '../services/waitlist';

export default function WaitlistForm({
  inputRef,
  onSuccessBurst,
  reducedMotion,
  idSuffix = 'hero',
  compact = false,
  metadata,
}) {
  const inputId = useId();
  const statusId = useId();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | local_only | error
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'loading') return;

    const check = validateEmail(email);
    if (!check.valid) {
      setStatus('error');
      setFeedback(check.message);
      return;
    }

    setStatus('loading');
    setFeedback('');

    try {
      const result = await submitWaitlistEmail(check.email, { metadata });
      if (result.persisted) {
        setStatus('success');
      } else {
        setStatus('local_only');
      }
      setFeedback(result.message);
      setEmail('');
      onSuccessBurst?.(check.email);
    } catch (err) {
      setStatus('error');
      setFeedback(err?.message || 'Unable to process request right now. Please try again.');
    }
  };

  const isSuccess = status === 'success' || status === 'local_only';

  return (
    <div className={`mx-auto w-full ${compact ? 'max-w-full' : 'max-w-[540px]'}`}>
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-describedby={feedback ? statusId : undefined}
        className="relative"
      >
        <label htmlFor={`${inputId}-${idSuffix}`} className="sr-only">
          Email address for the NOID waitlist
        </label>

        <div
          className={`flex flex-row items-center gap-1.5 rounded-full border bg-[#0a0a0d]/90 backdrop-blur-md transition-colors duration-200 ${
            compact ? 'p-1 sm:gap-1.5' : 'p-1.5 sm:gap-2'
          } ${
            status === 'error'
              ? 'border-[#ff1a1a]/80 shadow-[0_0_24px_rgba(255,26,26,0.18)]'
              : isSuccess
                ? 'border-white/30'
                : 'border-white/25 focus-within:border-white/55 focus-within:shadow-[0_0_28px_rgba(255,26,26,0.16)]'
          }`}
        >
          <input
            ref={inputRef}
            id={`${inputId}-${idSuffix}`}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="Your email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status === 'error') {
                setStatus('idle');
                setFeedback('');
              }
            }}
            aria-invalid={status === 'error'}
            disabled={status === 'loading'}
            className={`min-w-0 flex-1 bg-transparent text-[15px] text-white placeholder:text-zinc-400 focus:outline-none ${
              compact
                ? 'min-h-[42px] pl-3.5 pr-1 py-1 sm:min-h-[44px] sm:pl-4'
                : 'min-h-[44px] pl-3.5 pr-1 py-1.5 sm:min-h-[46px] sm:pl-5 sm:pr-2'
            }`}
          />

          <button
            type="submit"
            disabled={status === 'loading'}
            className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#b80f14] font-pixel text-white transition-all hover:bg-[#ff1a1a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505] ${
              compact
                ? 'min-h-[42px] px-3.5 py-1.5 text-[11px] tracking-[0.08em] sm:min-h-[44px] sm:px-5 sm:text-xs'
                : 'min-h-[44px] px-4 py-2 text-[11px] tracking-[0.08em] sm:min-h-[46px] sm:px-7 sm:text-sm sm:tracking-[0.1em]'
            }`}
          >
            {status === 'loading' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin sm:h-4 sm:w-4" aria-hidden="true" />
                <span>Sending...</span>
              </>
            ) : (
              <span>Let me in</span>
            )}
          </button>
        </div>
      </form>

      <AnimatePresence mode="wait">
        {feedback ? (
          <motion.div
            key={status}
            id={statusId}
            role={status === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.22 }}
            className={`mt-2.5 flex items-start justify-center gap-2 rounded-xl border px-3 py-2 text-left font-mono text-[11px] leading-snug sm:px-3.5 sm:text-xs sm:leading-relaxed ${
              status === 'error'
                ? 'border-[#ff1a1a]/40 bg-[#ff1a1a]/10 text-[#ff8a8a]'
                : status === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-white/15 bg-white/[0.04] text-zinc-300'
            }`}
          >
            {status === 'error' ? (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff4d4d]" aria-hidden="true" />
            ) : status === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            ) : (
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff4d4d]" aria-hidden="true" />
            )}
            <span>{feedback}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
