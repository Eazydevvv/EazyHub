import type { Metadata } from "next";
import { AuthForm } from "../_components/auth-form";

export const metadata: Metadata = {
  title: "Create your account | EazyHub",
  description: "Start your online shop with EazyHub.",
};

export default function Page() {
  return <AuthForm mode="signup" />;
}
