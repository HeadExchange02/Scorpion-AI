import { Suspense } from "react";
import { Container } from "@/components/ui";
import { LoginForm } from "@/components/portal/AuthForms";

export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Container className="py-14 sm:py-20">
      <Suspense>
        <LoginForm />
      </Suspense>
    </Container>
  );
}
