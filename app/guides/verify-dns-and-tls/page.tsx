import Link from "next/link";
import { canonical } from "../../seo";
import { Tutorial } from "../article";
const path = "/guides/verify-dns-and-tls";
const title = "Verify DNS and TLS after a site move";
const description =
  "A site can work on one network while another still reaches the previous host. Check the DNS answer and certificate separately before retiring an endpoint.";
export const metadata = {
  ...canonical(path),
  title: title + " | OpenDuty",
  description,
};
export default function Guide() {
  return (
    <Tutorial {...{ path, title, description }}>
      <h2>1. Record the expected answer</h2>
      <p>
        Before switching traffic, record the old and new A and AAAA addresses,
        any CNAME target and the old TTL. Confirm that the new endpoint already
        has a certificate covering the public hostname. Keep the old endpoint
        available during the transition.
      </p>
      <h2>2. Compare recursive resolvers</h2>
      <p>
        Enter your public hostname in{" "}
        <Link href="/tools/dns-propagation">DNS propagation</Link>. Suppose
        Google returns the new address while Cloudflare still returns the old
        one with a remaining TTL of 180 seconds. Wait three minutes and repeat
        the lookup. Geography and load balancing can also produce different
        answers.
      </p>
      <p>
        Check both address families with{" "}
        <Link href="/tools/dns-lookup">DNS lookup</Link>. A forgotten AAAA
        record can leave IPv6 clients on the previous host even after IPv4 has
        moved.
      </p>
      <h2>3. Test the hostname against each endpoint</h2>
      <p>
        For a server you operate, substitute your hostname and actual address
        below. This tests that address while keeping the hostname for TLS
        verification.
      </p>
      <pre className="overflow-auto rounded-xl bg-ink p-4 text-sm text-white">
        curl -I --resolve www.example.com:443:192.0.2.10
        https://www.example.com/
      </pre>
      <p>
        Compare the HTTPS response with the{" "}
        <Link href="/tools/ssl-checker">certificate checker</Link>. Verify the
        covered names and the UTC validity period. Different issuers or
        fingerprints can be legitimate when a CDN serves multiple certificates.
      </p>
      <h2>4. Check for remaining traffic</h2>
      <p>
        Repeat the lookup after the old TTL has elapsed and inspect requests
        reaching the old endpoint. If either address family still sends users
        there, investigate before shutting it down. Set up{" "}
        <Link href="/features#monitoring">recurring DNS and TLS checks</Link> to
        detect future changes.
      </p>
    </Tutorial>
  );
}
