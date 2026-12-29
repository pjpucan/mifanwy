import Link from "next/link"

export default function NotFound() {
  return <div className="wrap space-y-6 py-16"><h1 className="text-3xl font-bold">This page does not exist</h1><Link href="/" className="btn">Go to the front page</Link></div>
}
