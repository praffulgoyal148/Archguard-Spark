import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import AuthDialog from "@/components/ui/auth-modal";

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Create account | ArchGuard AI" }] }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const onOpenChange = useCallback((open: boolean) => {
    if (!open) navigate({ to: "/" });
  }, [navigate]);
  return <AuthDialog open mode="signup" onOpenChange={onOpenChange} />;
}
