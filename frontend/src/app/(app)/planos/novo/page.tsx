import { getAuthSession } from "@/lib/request-context";
import { redirect } from "next/navigation";
import PlanoFormPage from "../PlanoFormPage";

export default async function NovoPlanoPage() {
  const session = await getAuthSession();
  if (!session?.user) redirect("/login");
  return <PlanoFormPage />;
}
