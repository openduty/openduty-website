import puppeteer from "@cloudflare/puppeteer";

const maxRequests = 80;
const maxHosts = 12;
const maxBytes = 10 * 1024 * 1024;
const ms = (seconds) => Math.max(0, Math.round(seconds * 1000));

// CDP uses a monotonic clock and reuses request IDs along a redirect chain.
export function recordNetwork(session, stop) {
  const rows = [];
  const active = new Map();
  let startWall,
    start,
    load,
    last,
    bytes = 0;
  function finish(id, time, size, state) {
    const row = active.get(id);
    if (!row) return;
    row.duration = ms(time - start) - row.start;
    if (row.wait !== undefined) row.wait = Math.min(row.wait, row.duration);
    row.bytes = Math.max(0, size);
    row.state = state;
    active.delete(id);
    last = Math.max(last, time);
  }
  session.on(
    "Network.requestWillBeSent",
    ({ requestId, request, timestamp, wallTime, type, redirectResponse }) => {
      if (redirectResponse && active.has(requestId)) {
        active.get(requestId).status = redirectResponse.status;
        finish(
          requestId,
          timestamp,
          redirectResponse.encodedDataLength,
          "Redirect",
        );
      }
      if (!request.url.startsWith("https://") || rows.length >= maxRequests)
        return;
      const url = new URL(request.url);
      start ??= timestamp;
      startWall ??= wallTime;
      const row = {
        name: (url.hostname + url.pathname).slice(0, 300),
        type: type || "Other",
        start: ms(timestamp - start),
        state: "Pending",
        bytes: 0,
      };
      rows.push(row);
      active.set(requestId, row);
      last = timestamp;
    },
  );
  session.on(
    "Network.responseReceived",
    ({ requestId, response, timestamp }) => {
      const row = active.get(requestId);
      if (!row) return;
      row.status = response.status;
      const timing = response.timing;
      const received =
        timing?.receiveHeadersEnd >= 0
          ? timing.requestTime + timing.receiveHeadersEnd / 1000
          : timestamp;
      row.wait = Math.max(0, ms(received - start) - row.start);
    },
  );
  session.on("Network.dataReceived", ({ requestId, encodedDataLength }) => {
    const row = active.get(requestId);
    if (!row) return;
    row.bytes += encodedDataLength;
    bytes += encodedDataLength;
    if (bytes > maxBytes) stop();
  });
  session.on("Network.loadingFinished", (e) =>
    finish(e.requestId, e.timestamp, e.encodedDataLength, "Complete"),
  );
  session.on("Network.loadingFailed", (e) =>
    finish(
      e.requestId,
      e.timestamp,
      active.get(e.requestId)?.bytes ?? 0,
      "Failed",
    ),
  );
  session.on("Page.loadEventFired", (e) => {
    if (start !== undefined) load ??= e.timestamp;
  });
  return () => {
    if (!rows.length) throw new Error("Missing browser timings");
    const end = Math.max(last, load ?? 0);
    for (const row of active.values())
      row.duration = ms(end - start) - row.start;
    return {
      rows,
      loadMs: load === undefined ? null : ms(load - start),
      startWall,
      elapsedMs: ms(end - start),
    };
  };
}

export async function measurePage(binding, host, signal, isPublic, input = {}) {
  const browser = await puppeteer.launch(binding);
  try {
    signal.throwIfAborted();
    const page = (await browser.pages())[0] ?? (await browser.newPage());
    const viewports = {
      desktop: [1366, 768],
      tablet: [820, 1180],
      mobile: [390, 844],
    };
    const device = input.tool === "screenshot" ? input.device : "desktop";
    const [width, height] = viewports[device];
    await page.setViewport({ width, height, isMobile: device !== "desktop" });
    await page.bringToFront();
    await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    const session = await page.createCDPSession();
    await session.send("Network.enable");
    await session.send("Page.enable");
    let lcp,
      cls = 0,
      windowStart = -Infinity,
      lastShift = -Infinity,
      shift = 0;
    if (input.tool === "vitals") {
      session.on("PerformanceTimeline.timelineEventAdded", ({ event }) => {
        if (event.type === "largest-contentful-paint") lcp = event.time;
        const entry = event.layoutShiftDetails;
        if (!entry || entry.hadRecentInput) return;
        if (event.time - lastShift >= 1 || event.time - windowStart >= 5) {
          shift = 0;
          windowStart = event.time;
        }
        lastShift = event.time;
        shift += entry.value;
        cls = Math.max(cls, shift);
      });
      await session.send("PerformanceTimeline.enable", {
        eventTypes: ["largest-contentful-paint", "layout-shift"],
      });
    }
    let count = 0,
      partial = false;
    const hosts = new Map([[host, true]]);
    const snapshot = recordNetwork(session, () => {
      if (!partial) void session.send("Page.stopLoading").catch(() => {});
      partial = true;
    });
    page.on("request", async (request) => {
      try {
        const url = new URL(request.url());
        const safe =
          url.protocol === "https:" &&
          !url.port &&
          !url.username &&
          !url.password &&
          request.method() === "GET" &&
          request.redirectChain().length < 5 &&
          ++count <= maxRequests &&
          !partial;
        if (safe && !hosts.has(url.hostname) && hosts.size < maxHosts)
          hosts.set(
            url.hostname,
            isPublic(url.hostname).catch(() => false),
          );
        if (safe && (await hosts.get(url.hostname)))
          return await request.continue();
        if (count > maxRequests) partial = true;
        await request.abort();
      } catch {
        await request.abort().catch(() => {});
      }
    });
    try {
      await page.goto(`https://${host}/`, {
        waitUntil: "load",
        timeout: 8000,
        signal,
      });
    } catch (error) {
      if (!partial && error.name !== "TimeoutError") throw error;
      partial = true;
    }
    if (input.tool === "vitals" || input.tool === "screenshot")
      await new Promise((resolve) => setTimeout(resolve, 450));
    // Flush pending events from the separate CDP session before taking the snapshot.
    await session.send("Page.getFrameTree");
    const report = snapshot();
    if (!report.rows.some((row) => row.status)) throw new Error("No response");
    if (input.tool === "screenshot") {
      const { data: image } = await session.send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 75,
      });
      return { metrics: { device, width, height }, image };
    }
    if (input.tool === "vitals") {
      const fcp = await page.evaluate(
        () =>
          performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
      );
      return {
        metrics: {
          firstContentfulPaintMs: Number.isFinite(fcp)
            ? Math.round(fcp)
            : "Unavailable",
          largestContentfulPaintMs:
            lcp && report.startWall
              ? ms(lcp - report.startWall)
              : "Unavailable",
          layoutShift: +cls.toFixed(4),
          pageLoadMs: report.loadMs ?? "Incomplete",
        },
        note: "Single Chrome lab run through 450 ms after load. Interaction latency requires real user input.",
      };
    }
    delete report.startWall;
    return { ...report, partial: partial || report.loadMs === null };
  } finally {
    await browser.close();
  }
}
