import { redirect } from "next/navigation";

export default function MasPremiosRedirectPage() {
  redirect("/productos?tab=premios");
}
