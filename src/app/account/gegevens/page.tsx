import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountShell, Loading } from "@/components/account/AccountShell";
import { ProfileForm } from "@/components/account/AccountForms";
import { getMe } from "@/lib/server/account";

export const metadata: Metadata = { title: "Mijn gegevens", robots: { index: false, follow: false } };

async function Profile() {
  const me = await getMe();
  if (!me) redirect("/account");
  return (
    <AccountShell title="Mijn gegevens" intro={`Ingelogd als ${me.email}`} back={{ href: "/account", label: "Mijn account" }}>
      <ProfileForm me={{ firstName: me.firstName, lastName: me.lastName, phone: me.phone, street: me.address.street, district: me.address.district }} />
    </AccountShell>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Profile />
    </Suspense>
  );
}
