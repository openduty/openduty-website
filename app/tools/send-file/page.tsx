import { VaultPage, vaultMetadata } from "../vault-page";
const slug = "send-file";
const title = "Send a file securely";
const hint =
  "Send a file of up to 10 MB with an encrypted, expiring link. It is deleted after the download limit.";
export const metadata = vaultMetadata(slug, title, hint);
export default function Page() {
  return <VaultPage {...{ slug, title, hint }} kind="file" />;
}
