import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PawPrint, ShieldCheck, CalendarCheck2, Receipt } from 'lucide-react'
import { DemoBanner } from '../components/DemoBanner'

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      <DemoBanner />
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Left brand panel */}
        <div className="relative hidden lg:flex lg:w-[46%] flex-col justify-between bg-[#0F5C52] p-12 text-white overflow-hidden">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-[#D96B38]/20" />

          <Link to="/" className="relative z-10 inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
              <PawPrint className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight">PAWTOCOL</span>
              <p className="text-[11px] text-white/70">Pet-Care Operations Platform</p>
            </div>
          </Link>

          <div className="relative z-10 space-y-6 max-w-md">
            <h2 className="text-3xl font-extrabold leading-tight">
              Calm, coordinated care for every wagging tail and purr.
            </h2>
            <p className="text-sm leading-relaxed text-white/80">
              Multi-location grooming, supervised daycare, and preventive wellness — backed by
              vaccination compliance gates, real-time scheduling, and transparent paise-accurate
              billing.
            </p>
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3 text-sm text-white/90">
                <CalendarCheck2 className="h-4 w-4 text-[#F3B08E]" />
                Conflict-free staff & pet slot scheduling
              </div>
              <div className="flex items-center gap-3 text-sm text-white/90">
                <ShieldCheck className="h-4 w-4 text-[#F3B08E]" />
                Automated daycare vaccination compliance gate
              </div>
              <div className="flex items-center gap-3 text-sm text-white/90">
                <Receipt className="h-4 w-4 text-[#F3B08E]" />
                Instant invoices & partial or full payment tracking
              </div>
            </div>
          </div>

          <p className="relative z-10 text-xs text-white/60">
            PAWTOCOL · Pune Central & Mumbai Bandra
          </p>
        </div>

        {/* Right form panel */}
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-md">
            <Link to="/" className="mb-8 inline-flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F5C52] text-white">
                <PawPrint className="h-5 w-5" />
              </div>
              <span className="font-display text-lg font-extrabold text-[#1E1B18]">PAWTOCOL</span>
            </Link>

            <div className="mb-6">
              <h1 className="text-2xl font-extrabold text-[#1E1B18]">{title}</h1>
              <p className="mt-1.5 text-sm text-[#615950]">{subtitle}</p>
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
