import Link from "next/link";

import { LogoutButton } from "@/components/LogoutButton";

type Props = {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
};

export function AppHeader({ title, subtitle, backHref, backLabel }: Props) {
  return (
    <header className="topbar">
      <div>
        {backHref ? (
          <Link href={backHref} className="back-link">
            {backLabel ?? "Back"}
          </Link>
        ) : null}
        <div className="brand-mark">{title}</div>
        {subtitle ? <div className="muted">{subtitle}</div> : null}
      </div>
      <LogoutButton />
    </header>
  );
}
