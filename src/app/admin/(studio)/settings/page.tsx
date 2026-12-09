import { Suspense } from "react";
import { PageHeader } from "@/components/admin/kit";
import { requireAdmin } from "@/lib/admin/auth";
import { getMenuItems, getProfile, getSiteSettings, menuChoices } from "@/lib/admin/data";
import { KeysCode } from "../../forms";
import { MenuEditor, ProfileCard, SiteCard, StatusCard } from "./forms";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <Suspense>
      <Load />
    </Suspense>
  );
}

async function Load() {
  await requireAdmin();
  const [site, profile, menu, choices] = await Promise.all([getSiteSettings(), getProfile(), getMenuItems(), menuChoices()]);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" sub="You, your site's name and look, and its menu." />
      <div className="space-y-5">
        {profile && <StatusCard profile={profile} status={site.status} updatedAt={site.statusUpdatedAt} />}
        {profile && <ProfileCard profile={profile} />}
        <SiteCard title={site.title} icon={site.siteIcon} />
        <MenuEditor items={menu} choices={choices} />
        <section className="rounded-2xl border border-s-line p-4 text-s-ink-2">
          <h2 className="font-bold">For developer use</h2>
          <p className="text-sm">Only create a code when your developer or assistant asks you to.</p>
          <KeysCode />
        </section>
      </div>
    </div>
  );
}
