import puppeteer from "@cloudflare/puppeteer";

export function certificateDetails(details, now = Date.now()) {
  const from = details.validFrom() * 1000;
  const until = details.validTo() * 1000;
  if (!Number.isFinite(from) || !Number.isFinite(until) || until <= from)
    throw new Error("Missing validity period");
  return {
    subject: details.subjectName(),
    issuer: details.issuer(),
    names: details.subjectAlternativeNames(),
    protocol: details.protocol(),
    validFrom: new Date(from).toISOString(),
    validTo: new Date(until).toISOString(),
    checkedAt: new Date(now).toISOString(),
  };
}

export async function inspectCertificate(binding, host, signal) {
  const url = `https://${host}/`;
  const browser = await puppeteer.launch(binding);
  try {
    signal.throwIfAborted();
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    let sent = false;
    page.on("request", (request) => {
      const allow =
        !sent && request.isNavigationRequest() && request.url() === url;
      if (allow) sent = true;
      return (allow ? request.continue() : request.abort()).catch(() => {});
    });
    // Read the original response even when navigation ends in a blocked redirect.
    const response = page.waitForResponse(
      (r) => r.url() === url && r.request().isNavigationRequest(),
      { signal, timeout: 9500 },
    );
    const navigation = page.goto(url, { signal, timeout: 9500 }).then(() => {
      throw new Error("No certificate returned");
    });
    const first = await Promise.race([response, navigation]);
    const details = first.securityDetails();
    if (!details) throw new Error("Certificate unavailable");
    return certificateDetails(details);
  } finally {
    await browser.close();
  }
}
