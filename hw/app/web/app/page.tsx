// "/" → the first page of the role, or /login without a session.
import { redirect } from 'next/navigation';
import { currentUser, homePathFor } from '@/components/server/session';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await currentUser();
  redirect(user ? homePathFor(user) : '/login');
}
