import { redirect } from 'next/navigation';

/** The old dashboard merged into the start screen (v4). */
export default function OldDashboard() {
  redirect('/kiosk');
}
