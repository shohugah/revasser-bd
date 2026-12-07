import { LOCAL_TEST_MODE } from "./local-test";

// The Google Analytics measurement ID is public (every visitor's browser sees it). It is used only
// on the live shop, so previews and test copies never mix into the real visitor numbers.
export function gaId(): string {
  const id = process.env.GA_MEASUREMENT_ID?.trim() ?? "";
  const live = process.env.VERCEL_ENV === "production" || LOCAL_TEST_MODE;
  return live && /^G-[A-Z0-9]{4,16}$/.test(id) ? id : "";
}
