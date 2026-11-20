// Placeholder landing page (skeleton). Owner: Emanuel.
import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-semibold">Water Watch</h1>
      <p>Cooling the AI buildout without draining the town.</p>
      <div className="flex gap-4">
        <Link href="/operator" className="underline">Operator view</Link>
        <Link href="/public" className="underline">Public view</Link>
      </div>
    </main>
  );
}
