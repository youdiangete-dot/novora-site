// Supabase Auth supports email OTPs of 6–10 digits. Never truncate a token.
export const MEMBER_EMAIL_OTP_MIN = 6;
export const MEMBER_EMAIL_OTP_MAX = 10;
export const MEMBER_EMAIL_OTP_PATTERN = `[0-9]{${MEMBER_EMAIL_OTP_MIN},${MEMBER_EMAIL_OTP_MAX}}`;
const memberEmailOtp = new RegExp(`^(?:${MEMBER_EMAIL_OTP_PATTERN})$`);
export const isMemberEmailOtp = (code: unknown): code is string =>
  typeof code === "string" && memberEmailOtp.test(code) && !/[^0-9]/.test(code);
