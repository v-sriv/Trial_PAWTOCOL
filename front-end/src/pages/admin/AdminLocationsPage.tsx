import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Building2, Globe, MapPin, Pencil, Plus } from 'lucide-react'
import { api } from '../../api/client'
import type { LocationRead } from '../../api/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
} from '../../components/ui'
import { LocationFormModal } from '../../features/catalogue/CatalogueModals'

export function AdminLocationsPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingLocation, setEditingLocation] = useState<LocationRead | null>(null)

  const query = useQuery({
    queryKey: ['locations', { includeInactive: true }],
    queryFn: () => api.listLocations(true),
  })

  const locations = query.data ?? []

  return (
    <div>
      <PageHeader
        title="Care Locations"
        subtitle="Manage PAWTOCOL centers, street addresses, timezones, and active availability."
        action={
          <Button
            onClick={() => {
              setEditingLocation(null)
              setModalOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            Add Location
          </Button>
        }
      />

      {query.isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : locations.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No locations configured"
          description="Add your first pet-care center to start offering services."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Location
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {locations.map((loc) => (
            <Card key={loc.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-[#1E1B18]">{loc.name}</h2>
                    <Badge tone={loc.is_active ? 'success' : 'neutral'}>
                      {loc.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingLocation(loc)
                      setModalOpen(true)
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>

                <p className="inline-flex items-start gap-1.5 text-sm text-[#615950]">
                  <MapPin className="h-4 w-4 shrink-0 text-[#0F5C52] mt-0.5" />
                  <span>
                    {loc.address}, {loc.city}
                  </span>
                </p>

                <p className="inline-flex items-center gap-1.5 text-xs text-[#7D7469]">
                  <Globe className="h-3.5 w-3.5" />
                  Timezone: <strong className="text-[#1E1B18]">{loc.timezone}</strong>
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}

      <LocationFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditingLocation(null)
        }}
        location={editingLocation}
      />
    </div>
  )
}
