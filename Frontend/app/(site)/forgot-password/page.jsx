import { Suspense } from "react";
import { Container } from "@/components/ui";
import { ForgotPasswordForm } from "@/components/portal/AuthForms";

export const metadata = { title: "Reset password", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Container className="py-14 sm:py-20">
      <Suspense>
        <ForgotPasswordForm />
      </Suspense>
    </Container>
  );
}
