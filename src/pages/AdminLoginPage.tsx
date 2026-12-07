import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/admin/LoginForm";
import { usePageMeta } from "@/lib/use-page-meta";

export default function AdminLoginPage() {
  usePageMeta({ title: "Admin sign in", noindex: true });
  return (
    <AuthShell image="/images/svc-additions.jpg" heading="Staff area" points={["Review leads and messages", "Approve directory listings", "Publish articles and watch traffic"]}>
      <LoginForm />
    </AuthShell>
  );
}
