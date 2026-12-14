import type { Instrumentation } from "next";
// Send a fixed event class and status only. No request, error text or cookie export.
export const onRequestError: Instrumentation.onRequestError = async () => {
  const endpoint = process.env.ALERT_ENDPOINT;
  if (endpoint?.startsWith("https://") && process.env.ALERT_TOKEN)
    try {
      await fetch(endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          authorization: "Bearer " + process.env.ALERT_TOKEN,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          service: "veylora-capital",
          type: "application_failure",
          at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(2000),
      });
    } catch {
      console.error("Application alert delivery failed");
    }
};
