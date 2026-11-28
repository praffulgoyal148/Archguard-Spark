import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import AuthDialog from "@/components/ui/auth-modal";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Log in | ArchGuard AI" }] }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const onOpenChange = useCallback((open: boolean) => {
    if (!open) navigate({ to: "/" });
  }, [navigate]);
  return <AuthDialog open mode="login" onOpenChange={onOpenChange} />;
}
