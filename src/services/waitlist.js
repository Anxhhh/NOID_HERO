const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(rawEmail) {
  const email = (rawEmail || '').trim();
  if (!email) {
    return { valid: false, message: 'Enter an email address to request access.' };
  }
  if (email.length > 190 || !EMAIL_REGEX.test(email)) {
    return { valid: false, message: 'That does not look like a valid email address.' };
  }
  return { valid: true, email };
}

/** Sends the signup to the same-origin PHP endpoint on MilesWeb. */
export async function submitWaitlistEmail(rawEmail, { signal, metadata } = {}) {
  const check = validateEmail(rawEmail);
  if (!check.valid) {
    const err = new Error(check.message);
    err.code = 'INVALID_EMAIL';
    throw err;
  }

  const endpoint = import.meta.env.VITE_WAITLIST_ENDPOINT?.trim() || '/api/waitlist.php';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    credentials: 'same-origin',
    body: JSON.stringify({ email: check.email, ...(metadata ? { metadata } : {}) }),
    signal,
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // A non-JSON response is treated as a failed submission below.
  }

  if (!response.ok || payload?.success !== true) {
    const err = new Error(payload?.message || 'Unable to save your email right now. Please try again.');
    err.code = 'BACKEND_ERROR';
    throw err;
  }

  return {
    persisted: true,
    email: check.email,
    status: 'stored',
    message: payload.message || "You're on the list. Waitlist gets in first.",
  };
}
