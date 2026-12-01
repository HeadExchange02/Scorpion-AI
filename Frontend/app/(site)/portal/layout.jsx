import { redirect } from "next/navigation";
import { Container } from "@/components/ui";
import { PortalNav } from "@/components/portal/PortalNav";
import { Notice } from "@/components/portal/Notice";
import { getMe } from "@/lib/portal";

export const metadata = { title: "My account", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }) {
  const me = await getMe();
  if (me.status === 401) redirect("/login?next=/portal");
  if (me.status === 403) {
    return (
      <Container className="py-14">
        <Notice tone="error">This account is disabled. Please contact support.</Notice>
      </Container>
    );
  }
  if (!me.data) {
    return (
      <Container className="py-14">
        <Notice tone="error">Your account could not be loaded right now. Please try again in a minute.</Notice>
      </Container>
    );
  }
  return (
    <Container className="py-10 sm:py-14">
      <PortalNav name={me.data.name || me.data.email} />
      <div className="pt-8">{children}</div>
    </Container>
  );
}
