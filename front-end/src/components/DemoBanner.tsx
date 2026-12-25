import { useNavigate } from 'react-router-dom'
import { FlaskConical, RotateCcw } from 'lucide-react'
import { USE_MOCK_API } from '../api/client'
import { DEMO_ACCOUNTS } from '../api/mockData'
import { getHomePathForRole, useAuth } from '../features/auth/AuthContext'
import { useToast } from './ui/ToastProvider'

/**
 * Per PLAN.md Section 8 & AGENT.md Section 8:
 * Clearly label standalone mock-adapter behavior so users know no backend calls are made yet.
 */
export function DemoBanner() {
  const { user, login, resetDemo } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  if (!USE_MOCK_API) return null

  const handleQuickSwitch = async (email: string, password: string) => {
    try {
      const nextUser = await login({ email, password })
      toast.info(`Switched to ${nextUser.full_name}`, `Signed in as ${nextUser.role}`)
      navigate(getHomePathForRole(nextUser.role))
    } catch {
      toast.error('Switch failed', 'Could not switch demo account.')
    }
  }

  const handleReset = () => {
    resetDemo()
    toast.info('Demo data reset', 'Seeded bookings, pets, vaccinations and invoices restored.')
  }

  return (
    <div className="border-b border-[#E5DACB] bg-[#F4EFE6] px-4 py-1.5 text-xs text-[#544C43]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0F5C52]/10 px-2 py-0.5 font-semibold text-[#0F5C52]">
            <FlaskConical className="h-3 w-3" />
            Standalone Mock Mode
          </span>
          <span className="hidden sm:inline">
            Running on contract-compliant in-browser mock adapter (backend not connected yet).
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#7D7469]">Quick role:</span>
          {DEMO_ACCOUNTS.map((acc) => {
            const active = user?.email === acc.email
            return (
              <button
                key={acc.role}
                type="button"
                onClick={() => handleQuickSwitch(acc.email, acc.password)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0F5C52] text-white'
                    : 'bg-white/80 text-[#3F3A34] hover:bg-white border border-[#DED5C8]'
                }`}
              >
                {acc.role}
              </button>
            )
          })}
          <button
            type="button"
            onClick={handleReset}
            title="Reset demo state"
            className="ml-1 inline-flex items-center gap-1 rounded-md border border-[#DED5C8] bg-white/80 px-2 py-0.5 text-[11px] font-medium text-[#544C43] hover:bg-white cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}
