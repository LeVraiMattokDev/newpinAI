import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";

/** Primary call to action. Signed-in visitors go to the app; there is no checkout. */
export function PrimaryCta({ signedIn, labels, size = "lg" }: { signedIn: boolean; labels: { createAccount: string; openApp: string }; size?: "md" | "lg" }) {
  return (
    <Link href={signedIn ? "/chat" : "/sign-up"} className={buttonClasses("primary", size)}>
      {signedIn ? labels.openApp : labels.createAccount}
    </Link>
  );
}
