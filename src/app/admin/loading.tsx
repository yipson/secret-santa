import { Spinner } from "@/components/spinner";

export default function Loading() {
  return (
    <main className="flex min-h-[60dvh] items-center justify-center px-4">
      <Spinner />
    </main>
  );
}
