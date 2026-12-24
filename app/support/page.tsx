import type { Metadata } from "next";
import { AppShell } from "@/components/synapse/AppShell";
import { LegalArticle } from "@/components/synapse/LegalArticle";

export const metadata: Metadata = {
  title: "Support",
  description: "Answers to common questions about Synapse, and how to reach us.",
};

export default function SupportPage() {
  return (
    <AppShell>
      <LegalArticle doc="support" />
    </AppShell>
  );
}
