import { Suspense } from "react";
import { Container } from "@/components/ui";
import { ResetPasswordForm } from "@/components/portal/AuthForms";

export const metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Container className="py-14 sm:py-20">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </Container>
  );
}
