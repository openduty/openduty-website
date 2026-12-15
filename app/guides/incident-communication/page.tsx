import Link from "next/link";
import { canonical } from "../../seo";
import { Tutorial } from "../article";
const path = "/guides/incident-communication";
const title = "How to write an incident update";
const description =
  "Use these two Markdown templates to tell customers what is affected, what they can do and when they will hear from you again.";
export const metadata = {
  ...canonical(path),
  title: title + " | OpenDuty",
  description,
};
export default function Guide() {
  return (
    <Tutorial {...{ path, title, description }}>
      <h2>1. Describe the impact before the cause</h2>
      <p>
        Imagine a checkout service that times out after accepting some orders.
        Support has confirmed the symptom, but the cause is unknown. A useful
        first message gives the customer a safe next step.
      </p>
      <blockquote>
        12:05 UTC · Investigating
        <br />
        Some orders placed since 11:58 UTC are missing a confirmation screen.
        Check your order history before trying again to avoid duplicate
        purchases. We’re reviewing checkout requests and will update this page
        by 12:20 UTC.
      </blockquote>
      <a download href="/templates/incident-update.md">
        Download the incident update template (.md)
      </a>
      <h2>2. Publish the next update on time</h2>
      <p>
        At 12:20 UTC, publish the latest evidence even if the investigation
        continues. If a rollback has finished, distinguish the change from
        confirmed recovery. Use the{" "}
        <Link href="/tools/status-page-generator">status page generator</Link>{" "}
        to mark checkout as degraded while other components remain operational.
      </p>
      <h2>3. Explain how recovery was confirmed</h2>
      <blockquote>
        12:35 UTC · Resolved
        <br />
        Checkout confirmations returned to normal at 12:23 UTC after a rollback.
        Test orders completed successfully and timeout rates stayed at their
        usual level for 12 minutes. Contact support if an order is still missing
        from your history.
      </blockquote>
      <a download href="/templates/incident-resolution.md">
        Download the resolution template (.md)
      </a>
      <h2>4. Keep a separate internal review</h2>
      <p>
        In the{" "}
        <Link href="/tools/incident-postmortem-generator">
          postmortem generator
        </Link>
        , record acknowledgement, the resolution timeline and follow-up owners.
        Use the public preview and review every field for customer identifiers,
        internal links and credentials before publishing.
      </p>
    </Tutorial>
  );
}
