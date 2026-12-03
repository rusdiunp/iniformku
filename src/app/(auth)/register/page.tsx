import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "../auth-form";

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <>
      <h1 className="mb-4 text-center text-lg font-semibold">Create your account</h1>
      <AuthForm mode="register" />
    </>
  );
}
