import type { Metadata } from "next";
import { Composer } from "@/components/composer";

export const metadata: Metadata = { title: "Start an argument" };

export default function NewPage() {
  return <Composer />;
}
