import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, ShieldCheck } from 'lucide-react'
import { api } from '../../api/client'
import type { VaccinationRead } from '../../api/types'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  FormField,
  Input,
  LoadingSkeleton,
  PageHeader,
  Pagination,
} from '../../components/ui'
import { VaccinationStatusBadge } from '../../components/ui/StatusBadges'
import { useAuth } from '../../features/auth/AuthContext'
import { VaccinationModal } from '../../features/pets/VaccinationModal'
import { formatDate } from '../../lib/format'

/**
 * Shared Due & Overdue Vaccinations compliance view used by both STAFF and ADMIN portals.
 */
export function DueVaccinationsPage() {
  const { user } = useAuth()
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [recordingTarget, setRecordingTarget] = useState<VaccinationRead | null>(null)

  const query = useQuery({
    queryKey: ['vaccinations', { due: true, from: fromDate, to: toDate, page }],
    queryFn: () =>
      api.listDueVaccinations({
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        page_size: 15,
      }),
  })

  const petsQuery = useQuery({
    queryKey: ['pets', { lookup: 'vaccinations' }],
    queryFn: () => api.listPets({ page: 1, page_size: 100 }),
    enabled: user?.role === 'ADMIN',
  })

  const petNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of petsQuery.data?.items ?? []) {
      map.set(p.id, p.name)
    }
    return map
  }, [petsQuery.data])

  const data = query.data
  const items = data?.items ?? []

  return (
    <div>
      <PageHeader
        title="Vaccinations Due & Overdue"
        subtitle="Proactively renew overdue or upcoming pet boosters so daycare check-ins remain compliant."
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-3 items-end">
          <FormField label="Due From">
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(1)
              }}
            />
          </FormField>
          <FormField label="Due To">
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(1)
              }}
            />
          </FormField>
          {(fromDate || toDate) && (
            <Button
              variant="ghost"
              onClick={() => {
                setFromDate('')
                setToDate('')
                setPage(1)
              }}
            >
              Clear Date Filter
            </Button>
          )}
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : query.isError ? (
        <Alert tone="danger" title="Could not load due vaccinations">
          Please refresh and try again.
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="All vaccinations up to date"
          description="No overdue or due-soon vaccinations found for the selected date range."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE9E0] bg-[#FAF8F5] text-xs text-[#615950]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Pet</th>
                  <th className="px-5 py-3.5 font-semibold">Vaccination</th>
                  <th className="px-5 py-3.5 font-semibold">Last Administered</th>
                  <th className="px-5 py-3.5 font-semibold">Next Due</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9E0]">
                {items.map((v) => (
                  <tr key={v.id} className="hover:bg-[#FCFBF9]">
                    <td className="px-5 py-3.5 font-bold text-[#1E1B18]">
                      {v.pet_name || petNameById.get(v.pet_id) || `Pet #${v.pet_id.slice(0, 8)}`}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-medium text-[#1E1B18]">{v.vaccination_name}</span>
                      {v.veterinarian_notes && (
                        <p className="text-xs text-[#7D7469]">{v.veterinarian_notes}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#615950]">
                      {formatDate(v.administered_on)}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-[#1E1B18]">
                      {formatDate(v.next_due_on)}
                    </td>
                    <td className="px-5 py-3.5">
                      <VaccinationStatusBadge status={v.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button size="sm" onClick={() => setRecordingTarget(v)}>
                        <Plus className="h-3.5 w-3.5" />
                        Record Booster
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data && data.pages > 1 && (
            <div className="px-5 pb-4">
              <Pagination
                page={data.page}
                pages={data.pages}
                total={data.total}
                onPageChange={setPage}
              />
            </div>
          )}
        </Card>
      )}

      {recordingTarget && (
        <VaccinationModal
          open={Boolean(recordingTarget)}
          onClose={() => setRecordingTarget(null)}
          petId={recordingTarget.pet_id}
          petName={
            recordingTarget.pet_name ||
            petNameById.get(recordingTarget.pet_id) ||
            `Pet #${recordingTarget.pet_id.slice(0, 8)}`
          }
          defaultVaccineName={recordingTarget.vaccination_name}
        />
      )}
    </div>
  )
}
