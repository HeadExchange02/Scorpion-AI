import { Suspense } from "react";
import { Container } from "@/components/ui";
import { SignupForm } from "@/components/portal/AuthForms";

export const metadata = { title: "Create account", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Container className="py-14 sm:py-20">
      <Suspense>
        <SignupForm />
      </Suspense>
    </Container>
  );
}
