import { useId, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { submitWaitlistEmail, validateEmail } from '../services/waitlist';

export default function WaitlistForm({
  inputRef,
  onSuccessBurst,
  reducedMotion,
  idSuffix = 'hero',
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
      const result = await submitWaitlistEmail(check.email);
      if (result.persisted) {
        setStatus('success');
      } else {
        setStatus('local_only');
      }
      setFeedback(result.message);
      setEmail('');
      onSuccessBurst?.();
    } catch (err) {
      setStatus('error');
      setFeedback(err?.message || 'Unable to process request right now. Please try again.');
    }
  };

  const isSuccess = status === 'success' || status === 'local_only';

  return (
    <div className="mx-auto w-full max-w-[540px]">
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
          className={`flex flex-col gap-2.5 rounded-3xl border bg-[#0a0a0a]/90 p-1.5 backdrop-blur-md transition-colors duration-200 sm:flex-row sm:items-center sm:gap-2 sm:rounded-full sm:p-1.5 ${
            status === 'error'
              ? 'border-[#ff1a1a]/80 shadow-[0_0_24px_rgba(255,26,26,0.18)]'
              : isSuccess
                ? 'border-white/30'
                : 'border-white/20 focus-within:border-white/45 focus-within:shadow-[0_0_28px_rgba(255,26,26,0.14)]'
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
            className="min-h-[46px] w-full flex-1 bg-transparent px-4 py-2 text-base text-white placeholder:text-zinc-500 focus:outline-none sm:px-5 sm:text-[15px]"
          />

          <button
            type="submit"
            disabled={status === 'loading'}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#b80f14] px-6 py-2 font-pixel text-xs tracking-[0.1em] text-white transition-all hover:bg-[#ff1a1a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505] sm:min-h-[46px] sm:px-7 sm:text-sm"
          >
            {status === 'loading' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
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
            className={`mt-2.5 flex items-start justify-center gap-2 rounded-xl border px-3.5 py-2 text-left font-mono text-xs leading-relaxed ${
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
