import Link from "next/link";

export default function AdminNotFound() {
  return (
    <p>
      That admin page does not exist. <Link href="/admin" className="text-adm-brand underline">Back to the dashboard</Link>
    </p>
  );
}
