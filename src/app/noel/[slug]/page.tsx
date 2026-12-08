import { notFound } from "next/navigation";
import { loadCatalogue, matchCatalogue } from "@/lib/catalogue";
import { coffretCard } from "@/lib/coffret";
import { authViaBackoffice } from "@/lib/runtime-config";
import { NoelLanding } from "@/components/noel/NoelLanding";

// `/noel/<slug>` : l'adresse imprimée sous le QR d'une carte (`/fatima`, `/santa`…), la même pour toutes ses cartes.
export const metadata = { title: "Coffret de Noël Yelema", robots: { index: false, follow: false } };

export default async function NoelCardLanding({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = coffretCard(slug);
  if (!authViaBackoffice() || !card) notFound();
  const catalogue = await loadCatalogue().catch(() => null);
  const pic = catalogue ? matchCatalogue(catalogue.experts, card.key) : null;
  return <NoelLanding card={card} photoUrl={pic?.avatarUrl ?? pic?.portraitUrl ?? null} />;
}
