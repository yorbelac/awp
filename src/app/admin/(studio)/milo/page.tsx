import { Suspense } from "react";
import { PageHeader, Tabs } from "@/components/admin/kit";
import { requireAdmin } from "@/lib/admin/auth";
import { getConversation, getMiloSettings, listConversations } from "@/lib/admin/data";
import { Chats } from "./chats";
import { MiloSettingsForm } from "./settings-form";

export const metadata = { title: "Milo" };

export default function MiloPage({ searchParams }: PageProps<"/admin/milo">) {
  return (
    <Suspense>
      <Load searchParams={searchParams} />
    </Suspense>
  );
}

async function Load({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = sp.tab === "settings" ? "settings" : "chats";
  const chosen = typeof sp.c === "string" ? sp.c : null;
  const [settings, conversations] = await Promise.all([getMiloSettings(), listConversations()]);
  const messages = chosen ? await getConversation(chosen) : null;
  return (
    <div>
      {/* On a phone, an open chat gets the whole screen. */}
      <div className={tab === "chats" && chosen ? "max-lg:hidden" : ""}>
        <PageHeader title="Milo" sub="Your site's chat companion: what people asked, and how Milo talks." />
        <Tabs
          active={tab}
          tabs={[
            {
              key: "chats",
              label: "Chats",
              icon: "milo",
              href: "/admin/milo/",
              count: conversations.filter((c) => !c.trashed && !c.archived).length,
            },
            { key: "settings", label: "Settings", icon: "settings", href: "/admin/milo/?tab=settings" },
          ]}
        />
      </div>
      {tab === "chats" ? (
        <Chats conversations={conversations} chosen={chosen} messages={messages} settings={settings} />
      ) : (
        <MiloSettingsForm settings={settings} hasKey={!!process.env.OPENAI_API_KEY} />
      )}
    </div>
  );
}
