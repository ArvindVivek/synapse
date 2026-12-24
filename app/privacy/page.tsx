import type { Metadata } from "next";
import { AppShell } from "@/components/synapse/AppShell";
import { LegalArticle } from "@/components/synapse/LegalArticle";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Synapse does with your information, in plain English.",
};

export default function PrivacyPage() {
  return (
    <AppShell>
      <LegalArticle doc="privacy" />
    </AppShell>
  );
}
