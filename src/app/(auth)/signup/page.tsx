// TEST UI
import Link from "next/link";
import { checkUsername, signUp } from "@/actions/auth";
import { ActionForm } from "@/components/dev/ActionForm";

export default function SignupPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Create account</h1>
      <ActionForm
        action={signUp}
        submitLabel="Sign up"
        fields={[
          { name: "email", type: "email" },
          { name: "username", placeholder: "3–20: a-z 0-9 _ ." },
          { name: "displayName", label: "Display name" },
          { name: "password", type: "password", placeholder: "8+ chars, a letter and a number" },
        ]}
      />
      <h2>Check username availability</h2>
      <ActionForm action={checkUsername} passField="username" submitLabel="Check" fields={[{ name: "username" }]} />
      <p>
        <Link href="/login">Already have an account?</Link>
      </p>
    </main>
  );
}
