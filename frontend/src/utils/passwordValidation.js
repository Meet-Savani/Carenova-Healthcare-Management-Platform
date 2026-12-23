export const PASSWORD_REQUIREMENTS_MESSAGE =
  "Password must be at least 8 characters and include at least 1 lowercase letter, 1 uppercase letter, 1 number, and 1 special character.";

export const PASSWORD_RULES = [
  { key: "length", label: "Min. 8 characters", test: (pw) => pw.length >= 8 },
  { key: "lower", label: "1 lowercase letter", test: (pw) => /[a-z]/.test(pw) },
  { key: "upper", label: "1 uppercase letter", test: (pw) => /[A-Z]/.test(pw) },
  { key: "number", label: "1 number", test: (pw) => /[0-9]/.test(pw) },
  { key: "special", label: "1 special character", test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

/**
 * Checks whether the supplied password satisfies all strength requirements.
 */
export const isStrongPassword = (password) => {
  if (typeof password !== "string") return false;
  return PASSWORD_RULES.every((rule) => rule.test(password));
};

/**
 * Checks Confirm Password mismatch only after the user enters the last character
 * (when confirmPassword reaches password's length).
 */
export const getConfirmPasswordMismatchError = (password = "", confirmPassword = "") => {
  if (!password || !confirmPassword) return "";
  if (confirmPassword.length >= password.length && confirmPassword !== password) {
    return "Passwords do not match";
  }
  return "";
};
