import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface LogoutButtonProps {
  variant?: "secondary" | "ghost";
}

export function LogoutButton({ variant = "secondary" }: LogoutButtonProps) {
  return (
    <form action="/api/auth/logout" method="POST">
      <Button type="submit" variant={variant} size="sm">
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Sign Out</span>
      </Button>
    </form>
  );
}
