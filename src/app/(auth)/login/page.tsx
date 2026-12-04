// TEST UI — bare login page wired to the real actions.
import { Suspense } from "react";
import Link from "next/link";
import { signIn } from "@/actions/auth";
import { ActionForm } from "@/components/dev/ActionForm";

const ERRORS: Record<string, string> = {
  domain: "This email domain is not allowed.",
  inactive: "Your account has been deactivated.",
  link: "That link is invalid or has expired.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function LoginPage(props: Props) {
  return (
    <main style={{ padding: 24 }}>
      <h1>Sign in</h1>
      <Suspense fallback={null}>
        <LoginForms {...props} />
      </Suspense>
      <p>
        <Link href="/signup">Create an account</Link> · <Link href="/forgot-password">Forgot password?</Link>
      </p>
    </main>
  );
}

async function LoginForms({ searchParams }: Props) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <ActionForm
        action={signIn}
        fixed={{ next }}
        submitLabel="Sign in"
        fields={[
          { name: "identifier", label: "Username or email" },
          { name: "password", type: "password" },
        ]}
      />
    </>
  );
}
