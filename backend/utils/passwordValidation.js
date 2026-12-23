export const PASSWORD_REQUIREMENTS_MESSAGE =
  'Password must be at least 8 characters and include at least 1 lowercase letter, 1 uppercase letter, 1 number, and 1 special character.';

/**
 * Validates that a password meets complexity requirements:
 * 8+ chars, 1 lowercase, 1 uppercase, 1 digit, and 1 special character.
 */
export const isStrongPassword = (password) => {
  if (typeof password !== 'string') return false;
  return (
    password.length >= 8 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
};
