import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { backoffice, BackofficeError } from "@/lib/backoffice";
import { loadCatalogue, matchCatalogue } from "@/lib/catalogue";
import { cardOfCode, cardView, memberCards, NOEL_TOKEN, stepOf, type CardView } from "@/lib/coffret";
import { agentTabPath } from "@/lib/expert-tabs";
import { clientIp, trustedHops } from "@/lib/guest-access";
import { authViaBackoffice } from "@/lib/runtime-config";
import { currentInstance, currentPrincipal, readSession } from "@/lib/session";
import { NoelEntry } from "@/components/noel/NoelEntry";
import { GHOST_LINK, GOLD_BUTTON, NoelHeading, NoelShell } from "@/components/noel/NoelShell";

type Ctx = { params: Promise<{ token: string }> };

// La carte est personnelle : jamais indexée, jamais transmise en référent.
export const metadata = { title: "Ton coffret de Noël", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function NoelPage({ params }: Ctx) {
  const { token } = await params;
  if (!authViaBackoffice() || !NOEL_TOKEN.test(token)) notFound();
  const ip = clientIp(await headers(), Boolean(process.env.VERCEL), trustedHops(process.env.TRUSTED_PROXY_HOPS));
  let view: CardView;
  try {
    view = cardView(await backoffice.noelCard(token, ip));
  } catch (e) {
    if (e instanceof BackofficeError && e.status === 404) return <Ended title="Carte inconnue" text="Cette carte n’est pas valable. Vérifie le QR code de ta carte." />;
    return <Ended title="Un instant" text="Le service est momentanément indisponible. Réessaie dans un instant." retry={`/noel/${token}`} />;
  }
  const me = await currentPrincipal().catch(() => null);
  const step = stepOf(view, Boolean(me));
  const here = `/noel/${token}`;
  const login = `/login?next=${encodeURIComponent(here)}`;
  if (step === "chat") redirect((await cardPath(view, "chat")) ?? "/");
  if (step === "void") return <Ended title="Carte indisponible" text="Cette carte n’est plus valable." />;
  if (step === "closed") {
    const files = me ? await cardPath(view, "files") : null;
    return (
      <Ended title={`Tes 10 jours avec ${view.expert.name} sont terminés`} text="La conversation reste lisible, et tes livrables restent à toi.">
        <a href={files ?? login} className={GOLD_BUTTON}>{files ? "Voir mes livrables" : "Me connecter pour voir mes livrables"}</a>
      </Ended>
    );
  }
  if (step === "login") {
    return (
      <Ended title={`${view.expert.name} t’attend`} text="Ta carte est déjà activée. Connecte-toi pour retrouver ta conversation.">
        <a href={login} className={GOLD_BUTTON}>Me connecter</a>
      </Ended>
    );
  }
  const catalogue = await loadCatalogue().catch(() => null);
  const pic = catalogue && view.expert.key ? matchCatalogue(catalogue.experts, view.expert.key) : null;
  return <NoelEntry token={token} initial={view} hasSession={Boolean(me)} photoUrl={pic?.avatarUrl ?? pic?.portraitUrl ?? null} />;
}

// L'onglet de l'Expert de cette carte (par son code ; sinon son Expert) sur l'instance du membre ; null s'il n'est pas trouvé.
async function cardPath(view: CardView, tab: "chat" | "files"): Promise<string | null> {
  const session = await readSession();
  if (!session) return null;
  try {
    const [cards, instance] = await Promise.all([backoffice.noelCards(session.accessToken).then(memberCards), currentInstance()]);
    const card = cardOfCode(cards, view.code, view.expert.key);
    return card && instance ? agentTabPath(instance.id, tab, card.profile) : null;
  } catch {
    return null;
  }
}

function Ended({ title, text, retry, children }: { title: string; text: string; retry?: string; children?: React.ReactNode }) {
  return (
    <NoelShell>
      <NoelHeading title={title}>{text}</NoelHeading>
      {children}
      {retry && <a href={retry} className={GHOST_LINK}>Réessayer</a>}
    </NoelShell>
  );
}

