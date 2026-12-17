import type { Metadata } from "next";
import { AuthForm } from "../_components/auth-form";

export const metadata: Metadata = {
  title: "Reset your password | EazyHub",
  description: "Request a password reset link for your EazyHub account.",
};

export default function Page() {
  return <AuthForm mode="reset" />;
}
