import { loginAction } from "@/lib/actions/auth-actions";
import Image from "next/image";
import { hostedMode, platformOrigin } from "@/lib/hosted-platform";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  if (hostedMode()) {
    let accountUrl: string | undefined;
    try { accountUrl = platformOrigin() + "/account"; } catch { /* Incomplete hosted configuration fails closed. */ }
    return <main className="grid min-h-screen place-items-center p-5"><div className="w-full max-w-md rounded-3xl border border-slate-700 bg-slate-900 p-7"><p className="eyebrow">Your hosted studio</p><h1 className="mt-3 text-3xl font-black text-white">Take the host chair.</h1><p className="my-5 text-slate-300">Open this studio from your account to sign in securely.</p>{params.error && <p className="mb-5 text-amber-200">Your sign-in link expired or could not be verified. Open a fresh link from your account.</p>}{accountUrl ? <a className="button-primary" href={accountUrl}>Go to my account</a> : <p className="text-amber-200">Hosted sign-in is not configured yet.</p>}</div></main>;
  }
  const missingSetup = !process.env.ADMIN_PASSWORD || !process.env.AUTH_SECRET;
  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top,#15375b,transparent_45%),#09101c] p-5">
      <form action={loginAction} className="w-full max-w-md rounded-3xl border border-slate-700 bg-slate-900/90 p-6 shadow-2xl shadow-black/40 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <div><p className="eyebrow">AI Phone-In / Studio</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white">You’re up next.</h1></div>
          <Image src="/branding/caller-relaxed.png" alt="" width={100} height={112} className="h-24 w-24 object-contain" />
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-300">Pick a show, meet the callers and try a sample call. Your mic stays off until you connect.</p>
        {missingSetup ? <p role="alert" className="mt-4 rounded-lg bg-amber-300/10 p-3 text-sm leading-6 text-amber-100">Finish setup first. Set <code>ADMIN_PASSWORD</code> and <code>AUTH_SECRET</code> in your server environment or local <code>.env.local</code> file, then restart Studio.</p>
          : params.error && <p role="alert" className="mt-4 rounded-lg bg-red-500/15 p-3 text-sm text-red-200">The password was not accepted. Check your Studio password and try again.</p>}
        <label className="mt-6 block"><span className="label">Admin password</span><input className="field" name="password" type="password" autoComplete="current-password" required autoFocus /></label>
        <p className="mt-2 text-xs leading-5 text-slate-400">Self-hosting? Use <code>ADMIN_PASSWORD</code> from your server settings, not an API key.</p>
        <button className="button-primary mt-6 w-full" disabled={missingSetup} type="submit">Enter Studio</button>
      </form>
    </main>
  );
}
