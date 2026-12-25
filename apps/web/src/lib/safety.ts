/**
 * The trusted-contact alert, off until it can be relied on.
 * It watches from an open web page, so it stops when the phone locks, and it needs a working SMS account.
 * Before turning it on: send a real alert to a real phone, and put it back in the privacy page.
 */
export const SAFETY_ALERT: boolean = false;
