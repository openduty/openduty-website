import { InputError } from "./planning.mjs";
export function uptimeBadge({ availability, period }) {
  if (
    !Number.isFinite(availability) ||
    availability < 0 ||
    availability > 100 ||
    Number(availability.toFixed(5)) !== availability
  )
    throw new InputError(
      "Enter an uptime percentage from 0 to 100 with up to five decimal places.",
    );
  if (!["24h", "7d", "30d", "90d", "365d"].includes(period))
    throw new InputError("Choose a reporting period.");
  const label =
    "Reported uptime over " + period + " — " + availability + "% (static)";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="238" height="28" role="img" aria-label="${label}"><title>${label}</title><rect width="238" height="28" rx="6" fill="#101827"/><path fill="#1555ed" d="M143 0h89q6 0 6 6v16q0 6-6 6h-89z"/><g text-anchor="middle" fill="white" font-family="system-ui,sans-serif" font-size="12"><text x="71" y="18">uptime · ${period} · static</text><text x="190" y="18" font-weight="600">${availability}%</text></g></svg>`;
  const url =
    "https://openduty.com/badges/uptime/" +
    period +
    "/" +
    availability +
    ".svg";
  return {
    label,
    svg,
    url,
    markdown: "![" + label + "](" + url + ")",
    html: '<img src="' + url + '" alt="' + label + '" width="238" height="28">',
  };
}
