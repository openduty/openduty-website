import { VaultPage, vaultMetadata } from "../vault-page";
const slug = "secret-share";
const title = "One-time secret sharing";
const hint =
  "Share a password or key with a link that works once. Your browser encrypts it, so we cannot read it.";
export const metadata = vaultMetadata(slug, title, hint);
export default function Page() {
  return <VaultPage {...{ slug, title, hint }} kind="secret" />;
}
