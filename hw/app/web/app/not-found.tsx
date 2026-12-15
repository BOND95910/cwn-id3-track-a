import Link from 'next/link';

export default function NotFound() {
  return (
    <div data-testid="page-not-found" className="mx-auto mt-10 max-w-md rounded-lg bg-white p-8 text-center shadow">
      <h1 className="text-xl font-bold">ไม่พบหน้านี้</h1>
      <Link href="/" className="mt-4 inline-block text-sky-700 underline">
        กลับหน้าแรก
      </Link>
    </div>
  );
}
