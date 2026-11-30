// Password rules shown as a live checklist. The backend enforces the same rules
// (backend/apps/api/core/password_policy.py) plus checks for common passwords, easy
// sequences and the person's own name or email; keep the two in sync.

export const PASSWORD_MIN_LENGTH = 10;

export const PASSWORD_RULES: { key: string; label: string; test: (pw: string) => boolean }[] = [
  { key: "length", label: `At least ${PASSWORD_MIN_LENGTH} characters`, test: (pw) => pw.length >= PASSWORD_MIN_LENGTH },
  { key: "upper", label: "An upper-case letter (A-Z)", test: (pw) => /[A-Z]/.test(pw) },
  { key: "lower", label: "A lower-case letter (a-z)", test: (pw) => /[a-z]/.test(pw) },
  { key: "number", label: "A number (0-9)", test: (pw) => /\d/.test(pw) },
  { key: "special", label: "A special character, like ! @ # $ % - _", test: (pw) => /[^A-Za-z0-9\s]/.test(pw) },
];

export function passwordMeetsRules(pw: string): boolean {
  return pw.length <= 128 && PASSWORD_RULES.every((r) => r.test(pw));
}
