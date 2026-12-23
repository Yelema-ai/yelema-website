import { SantaCall } from "./SantaCall";

// `/noel/appel` — le bouton vert de la page du coffret : un appel au Père Noël partagé, sans compte (hôte du coffret seul, `proxy.ts`).
export const metadata = { title: "Appel du Père Noël — Yelema", robots: { index: false, follow: false } };

export default function SantaCallPage() {
  return <SantaCall />;
}
