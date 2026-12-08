import { notFound } from "next/navigation";
import { authViaBackoffice } from "@/lib/runtime-config";
import { NoelConfirm } from "@/components/noel/NoelConfirm";

// `/noel/confirmer/<lien>` : le lien de l'e-mail de confirmation ; le clic sur la page confirme, pas son ouverture.
export const metadata = { title: "Confirme ton inscription", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function NoelConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!authViaBackoffice() || !/^[A-Za-z0-9_-]{43}$/.test(token)) notFound();
  return <NoelConfirm token={token} />;
}
