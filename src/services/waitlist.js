const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(rawEmail) {
  const email = (rawEmail || '').trim();
  if (!email) {
    return { valid: false, message: 'Enter an email address to request access.' };
  }
  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { valid: false, message: 'That does not look like a valid email address.' };
  }
  return { valid: true, email };
}

/**
 * Adapter ready for Supabase Edge Functions, Firebase HTTPS Functions, or any REST endpoint.
 * Configure VITE_WAITLIST_ENDPOINT in .env to persist submissions to a real backend.
 * Never claims persistence when no backend is configured.
 */
export async function submitWaitlistEmail(rawEmail, { signal, metadata } = {}) {
  const check = validateEmail(rawEmail);
  if (!check.valid) {
    const err = new Error(check.message);
    err.code = 'INVALID_EMAIL';
    throw err;
  }

  const endpoint = import.meta.env.VITE_WAITLIST_ENDPOINT?.trim();

  if (!endpoint) {
    // Brief intentional delay so loading state and feedback transitions feel responsive
    await new Promise((resolve) => setTimeout(resolve, 650));
    return {
      persisted: false,
      email: check.email,
      status: 'unconfigured',
      message:
        'Email verified locally — connect VITE_WAITLIST_ENDPOINT (Supabase / Firebase) to store entries.',
    };
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      email: check.email,
      source: 'noid-waitlist-web',
      ...(metadata ? { metadata } : {}),
      submittedAt: new Date().toISOString(),
    }),
    signal,
  });

  if (!response.ok) {
    let serverMsg = `Request failed (${response.status}). Please try again.`;
    try {
      const payload = await response.json();
      if (payload?.error || payload?.message) {
        serverMsg = payload.error || payload.message;
      }
    } catch {
      // Ignore non-JSON error bodies
    }
    const err = new Error(serverMsg);
    err.code = 'BACKEND_ERROR';
    throw err;
  }

  return {
    persisted: true,
    email: check.email,
    status: 'stored',
    message: "You're on the list. Waitlist gets in first.",
  };
}
