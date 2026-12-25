import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Mail, Phone, Plus, Users } from 'lucide-react'
import { api } from '../../api/client'
import type { ServiceCategory } from '../../api/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  Select,
} from '../../components/ui'
import { CategoryBadge } from '../../components/ui/StatusBadges'
import { StaffFormModal } from '../../features/catalogue/CatalogueModals'

export function AdminStaffPage() {
  const [category, setCategory] = useState<ServiceCategory | ''>('')
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)

  const query = useQuery({
    queryKey: ['staff', { category, page }],
    queryFn: () =>
      api.listStaff({
        service_category: category || undefined,
        page,
        page_size: 12,
      }),
  })

  const data = query.data
  const items = data?.items ?? []

  return (
    <div>
      <PageHeader
        title="Staff Roster"
        subtitle="Manage groomers, daycare leads, and wellness specialists with category capabilities."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Staff Member
          </Button>
        }
      />

      <Card className="mb-6 p-4">
        <div className="w-64">
          <Select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as ServiceCategory | '')
              setPage(1)
            }}
          >
            <option value="">All Service Capabilities</option>
            <option value="GROOMING">Grooming</option>
            <option value="DAYCARE">Daycare</option>
            <option value="WELLNESS">Wellness</option>
          </Select>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No staff found"
          description="Add a staff member or adjust your capability filter."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Staff
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {items.map((sp) => (
              <Card key={sp.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#1E1B18]">{sp.full_name}</h2>
                    <p className="text-xs text-[#615950]">{sp.title || 'Pet-Care Specialist'}</p>
                  </div>
                  <Badge tone={sp.is_available ? 'success' : 'neutral'}>
                    {sp.is_available ? 'Available' : 'Unavailable'}
                  </Badge>
                </div>

                <div className="space-y-1 text-xs text-[#615950]">
                  <p className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#0F5C52]" />
                    {sp.email}
                  </p>
                  {sp.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-[#0F5C52]" />
                      {sp.phone}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {sp.service_categories?.length ? (
                    sp.service_categories.map((cat) => (
                      <CategoryBadge key={cat} category={cat} />
                    ))
                  ) : (
                    <span className="text-xs text-[#8E857B]">No categories assigned</span>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {data && (
            <Pagination
              page={data.page}
              pages={data.pages}
              total={data.total}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      <StaffFormModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  )
}
