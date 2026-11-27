import type { Metadata } from "next";
import { AuthPage } from "../auth-page";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage({ searchParams }: PageProps<"/[locale]/sign-up">) {
  return <AuthPage mode="sign-up" searchParams={searchParams} />;
}
