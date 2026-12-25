import { Link } from 'react-router-dom'
import { PawPrint } from 'lucide-react'
import { Button } from '../components/ui'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F2F0] text-[#0F5C52]">
        <PawPrint className="h-7 w-7" />
      </div>
      <h1 className="text-3xl font-extrabold text-[#1E1B18]">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-[#615950]">
        The page you are looking for doesn’t exist or may have moved.
      </p>
      <Link to="/" className="mt-6">
        <Button>Back to Home</Button>
      </Link>
    </div>
  )
}
