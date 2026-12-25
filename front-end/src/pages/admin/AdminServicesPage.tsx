import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock, MapPin, Pencil, Plus, Power, Scissors } from 'lucide-react'
import { api } from '../../api/client'
import { ApiError, type ServiceCategory, type ServiceRead, type ServiceVariantRef } from '../../api/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  Select,
} from '../../components/ui'
import { CategoryBadge } from '../../components/ui/StatusBadges'
import { useToast } from '../../components/ui/ToastProvider'
import { ServiceFormModal, VariantFormModal } from '../../features/catalogue/CatalogueModals'
import { formatDuration, formatPaise } from '../../lib/format'

export function AdminServicesPage() {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [category, setCategory] = useState<ServiceCategory | ''>('')
  const [serviceModalOpen, setServiceModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<ServiceRead | null>(null)

  const [variantModalOpen, setVariantModalOpen] = useState(false)
  const [variantParentService, setVariantParentService] = useState<ServiceRead | null>(null)
  const [editingVariant, setEditingVariant] = useState<ServiceVariantRef | null>(null)

  const locationsQuery = useQuery({
    queryKey: ['locations', { includeInactive: true }],
    queryFn: () => api.listLocations(true),
  })

  const servicesQuery = useQuery({
    queryKey: ['services', { admin: true, category }],
    queryFn: () =>
      api.listServices({
        category: category || undefined,
        include_inactive: true,
        page_size: 50,
      }),
  })

  const toggleActiveMutation = useMutation({
    mutationFn: (svc: ServiceRead) => api.updateService(svc.id, { is_active: !svc.is_active }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      toast.info(
        updated.is_active ? `${updated.name} activated` : `${updated.name} deactivated`,
        'Catalogue visibility updated immediately.',
      )
    },
    onError: (err) => {
      toast.error('Update failed', err instanceof ApiError ? err.message : 'Error')
    },
  })

  const services = servicesQuery.data?.items ?? []
  const locations = locationsQuery.data ?? []

  return (
    <div>
      <PageHeader
        title="Services & Variants"
        subtitle="Manage grooming, daycare, and wellness packages, variant pricing add-ons, and offered centers."
        action={
          <Button
            onClick={() => {
              setEditingService(null)
              setServiceModalOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            New Service
          </Button>
        }
      />

      <Card className="mb-6 p-4">
        <div className="w-56">
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value as ServiceCategory | '')}
          >
            <option value="">All Categories</option>
            <option value="GROOMING">Grooming</option>
            <option value="DAYCARE">Daycare</option>
            <option value="WELLNESS">Wellness</option>
          </Select>
        </div>
      </Card>

      {servicesQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : services.length === 0 ? (
        <EmptyState
          icon={<Scissors className="h-6 w-6" />}
          title="No services configured"
          description="Create your first grooming, daycare, or wellness service."
          action={
            <Button
              onClick={() => {
                setEditingService(null)
                setServiceModalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              Create Service
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {services.map((svc) => (
            <Card key={svc.id} className="p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-[#1E1B18]">{svc.name}</h2>
                    <CategoryBadge category={svc.category} />
                    <Badge tone={svc.is_active ? 'success' : 'neutral'}>
                      {svc.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  {svc.description && (
                    <p className="max-w-2xl text-sm text-[#615950]">{svc.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#544C43]">
                    <span className="font-bold tabular-nums text-[#0F5C52]">
                      Base: {formatPaise(svc.base_price_paise)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-[#7D7469]" />
                      {formatDuration(svc.duration_minutes)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#7D7469]" />
                      {svc.locations.length > 0
                        ? svc.locations.map((l) => l.name).join(', ')
                        : 'No locations assigned'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingService(svc)
                      setServiceModalOpen(true)
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={toggleActiveMutation.isPending}
                    onClick={() => toggleActiveMutation.mutate(svc)}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {svc.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </div>

              {/* Variants Section */}
              <div className="mt-4 border-t border-[#EFE9E0] pt-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#615950]">
                    Service Variants ({svc.variants.length})
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setVariantParentService(svc)
                      setEditingVariant(null)
                      setVariantModalOpen(true)
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Variant
                  </Button>
                </div>

                {svc.variants.length === 0 ? (
                  <p className="text-xs text-[#8E857B]">
                    No variants added yet. Customers will book using base price and duration.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {svc.variants.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#1E1B18]">{v.name}</p>
                          <p className="text-[#615950] tabular-nums">
                            +{formatPaise(v.additional_price_paise)} ·{' '}
                            {v.duration_delta_minutes >= 0 ? '+' : ''}
                            {v.duration_delta_minutes} min
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setVariantParentService(svc)
                            setEditingVariant(v)
                            setVariantModalOpen(true)
                          }}
                          className="rounded-lg p-1.5 text-[#615950] hover:bg-white hover:text-[#1E1B18] cursor-pointer"
                          title="Edit variant"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ServiceFormModal
        open={serviceModalOpen}
        onClose={() => {
          setServiceModalOpen(false)
          setEditingService(null)
        }}
        service={editingService}
        locations={locations}
      />

      <VariantFormModal
        open={variantModalOpen}
        onClose={() => {
          setVariantModalOpen(false)
          setVariantParentService(null)
          setEditingVariant(null)
        }}
        service={variantParentService}
        variant={editingVariant}
      />
    </div>
  )
}
