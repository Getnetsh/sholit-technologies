import Link from "next/link";
import { cookies } from "next/headers";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata = { title: "Reset password | Sholit Technologies", robots: { index: false, follow: false } };

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const initialReady = Boolean((await cookies()).get("sholit_admin_session")?.value);
  return <main id="main" className="shell section subpage">
    <h1>Reset your password</h1>
    <p>Choose a new password for your staff account.</p>
    <ResetPasswordForm error={error} initialReady={initialReady} />
    <p><Link href="/admin">Return to sign in</Link></p>
  </main>;
}
