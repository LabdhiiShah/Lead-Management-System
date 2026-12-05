export const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
export const TEN_DIGIT_PHONE_REGEX = /^\d{10}$/;

export function isValidGmail(email: string): boolean {
  return GMAIL_REGEX.test(email.trim().toLowerCase());
}

export function isValidTenDigitPhone(phone: string): boolean {
  return TEN_DIGIT_PHONE_REGEX.test(phone.trim());
}
