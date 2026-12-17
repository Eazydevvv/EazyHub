import type { Metadata } from "next";
import { AuthForm } from "../_components/auth-form";

export const metadata: Metadata = {
  title: "Log in | EazyHub",
  description: "Log in to your EazyHub account.",
};

export default function Page() {
  return <AuthForm mode="login" />;
}
