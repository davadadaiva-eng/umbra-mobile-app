# Fix: "Error sending confirmation email"

This error comes from Supabase, not from the app. Supabase tries to send a confirm email and fails, so signup stops with HTTP 500. The app now shows a short message that points here.

## Why

Your project has **Confirm email = ON** (Authentication → Providers → Email → "Confirm email"), and the built-in email service cannot send. The built-in service also stops after a few emails.

## Fix A — fastest (no email needed)

1. Open your Supabase project.
2. Left menu: **Authentication → Providers → Email**.
3. Turn **OFF** "Confirm email".
4. Save.

New users can then sign up and sign in at once. Password reset still works only if email sending works — see Fix B.

## Fix B — keep confirm emails (best for real launch)

1. Create a free email sender: Resend, Brevo, or Amazon SES.
2. In Supabase: **Project Settings → Authentication → SMTP Settings** (or **Authentication → SMTP** in newer dashboards).
3. Turn ON "Enable custom SMTP" and paste host, port, user, password, and sender email from your provider.
4. Send a test email. It must arrive.
5. Keep "Confirm email" ON if you want confirmation.

## Check it works

Run this in a terminal. It must **not** return `Error sending confirmation email`:

```bash
curl -X POST "https://wsluncmaitdbjivnozhu.supabase.co/auth/v1/signup" \
  -H "apikey: YOUR_ANON_KEY" -H "Content-Type: application/json" \
  -d '{"email":"test-mail@example.com","password":"TestPass123!"}'
```

## After the fix

- Sign up in the app with a new email.
- If you used Fix B, open the confirm link in the email, then sign in.
- If you used Fix A, sign in at once. No confirm email is sent.

The app cannot change these settings for you. They live only in the Supabase dashboard.
