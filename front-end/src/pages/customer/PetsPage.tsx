import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CalendarPlus, PawPrint, Pencil, Plus, ShieldCheck } from 'lucide-react'
import { api } from '../../api/client'
import type { PetRead } from '../../api/types'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
} from '../../components/ui'
import { VaccinationStatusBadge } from '../../components/ui/StatusBadges'
import { PetFormModal } from '../../features/pets/PetFormModal'
import { calculateAgeLabel, formatDate } from '../../lib/format'

function PetVaccinationPanel({ petId }: { petId: string }) {
  const query = useQuery({
    queryKey: ['pet-vaccinations', petId],
    queryFn: () => api.listPetVaccinations(petId),
  })

  if (query.isLoading) {
    return <p className="text-xs text-[#7D7469]">Loading vaccination records…</p>
  }

  const records = query.data ?? []
  if (records.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[#DDD4C8] p-3 text-xs text-[#7D7469]">
        No vaccination records logged yet. Staff or admin can record vaccinations during a visit.
      </p>
    )
  }

  const hasOverdue = records.some((r) => r.status === 'OVERDUE')

  return (
    <div className="space-y-2">
      {hasOverdue && (
        <Alert tone="warning" title="Daycare Eligibility Notice">
          An overdue mandatory vaccination will block daycare check-in until updated by staff.
        </Alert>
      )}
      <div className="space-y-2">
        {records.map((vax) => (
          <div
            key={vax.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] px-3.5 py-2.5 text-xs"
          >
            <div>
              <p className="font-bold text-[#1E1B18]">{vax.vaccination_name}</p>
              <p className="text-[#615950]">
                Administered: {formatDate(vax.administered_on)} · Next due:{' '}
                <strong className="text-[#1E1B18]">{formatDate(vax.next_due_on)}</strong>
              </p>
              {vax.veterinarian_notes && (
                <p className="mt-0.5 text-[11px] text-[#7D7469]">{vax.veterinarian_notes}</p>
              )}
            </div>
            <VaccinationStatusBadge status={vax.status} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function PetsPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPet, setEditingPet] = useState<PetRead | null>(null)

  const petsQuery = useQuery({
    queryKey: ['pets'],
    queryFn: () => api.listPets({ page_size: 50 }),
  })

  const pets = petsQuery.data?.items ?? []

  return (
    <div>
      <PageHeader
        title="My Pets"
        subtitle="Maintain breed, weight, allergy, medical condition, and vaccination details for every pet."
        action={
          <Button
            onClick={() => {
              setEditingPet(null)
              setModalOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            Add Pet
          </Button>
        }
      />

      {petsQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : petsQuery.isError ? (
        <Alert tone="danger" title="Could not load pets">
          Please refresh or sign in again.
        </Alert>
      ) : pets.length === 0 ? (
        <EmptyState
          icon={<PawPrint className="h-6 w-6" />}
          title="No pets registered yet"
          description="Add your dog or cat so our groomers and daycare team have accurate care and allergy notes."
          action={
            <Button
              onClick={() => {
                setEditingPet(null)
                setModalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              Add Your First Pet
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {pets.map((pet) => (
            <Card key={pet.id} className="flex flex-col justify-between p-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F2F0] text-lg font-extrabold text-[#0F5C52]">
                      {pet.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-[#1E1B18]">{pet.name}</h2>
                        <Badge tone="neutral">{pet.species}</Badge>
                      </div>
                      <p className="text-xs text-[#615950]">
                        {pet.breed || 'Breed unspecified'} · {calculateAgeLabel(pet.date_of_birth)}
                        {pet.weight_kg !== null ? ` · ${pet.weight_kg} kg` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingPet(pet)
                        setModalOpen(true)
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Link to={`/customer/book?petId=${pet.id}`}>
                      <Button size="sm">
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Book
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Medical & Care Callouts */}
                <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] p-3">
                    <span className="font-semibold text-[#615950]">Allergies</span>
                    <p className="mt-1 font-medium text-[#1E1B18]">
                      {pet.allergies ? (
                        <span className="inline-flex items-center gap-1 text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {pet.allergies}
                        </span>
                      ) : (
                        'None reported'
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] p-3">
                    <span className="font-semibold text-[#615950]">Medical Conditions</span>
                    <p className="mt-1 font-medium text-[#1E1B18]">
                      {pet.medical_conditions || 'None reported'}
                    </p>
                  </div>
                </div>

                {pet.notes && (
                  <p className="text-xs leading-relaxed text-[#5C564F]">
                    <strong className="text-[#1E1B18]">Care notes:</strong> {pet.notes}
                  </p>
                )}

                {/* Vaccinations */}
                <div className="border-t border-[#EFE9E0] pt-4">
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F5C52]">
                    <ShieldCheck className="h-4 w-4" />
                    Vaccination Records
                  </div>
                  <PetVaccinationPanel petId={pet.id} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <PetFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditingPet(null)
        }}
        pet={editingPet}
      />
    </div>
  )
}
