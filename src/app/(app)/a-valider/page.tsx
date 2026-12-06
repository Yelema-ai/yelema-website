import { PendingApprovalsPage } from "@/components/approvals/PendingApprovalsPage";

// Every request an expert waits on, opened by « Tout voir » (the banner and the bell), never from the menu.
export default function Page() {
  return <PendingApprovalsPage />;
}
