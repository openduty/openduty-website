import { VaultPage, vaultMetadata } from "../vault-page";
const slug = "pastebin";
const title = "Encrypted pastebin";
const hint =
  "Paste text and share an encrypted link that expires. Choose one view or many.";
export const metadata = vaultMetadata(slug, title, hint);
export default function Page() {
  return <VaultPage {...{ slug, title, hint }} kind="paste" />;
}
