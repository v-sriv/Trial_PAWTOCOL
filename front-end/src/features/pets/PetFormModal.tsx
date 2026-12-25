import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError, type PetRead } from '../../api/types'
import { Button, FormField, Input, Modal, Select, Textarea } from '../../components/ui'
import { useToast } from '../../components/ui/ToastProvider'

const petSchema = z.object({
  name: z.string().min(1, 'Pet name is required').max(100),
  species: z.string().min(1, 'Species is required').max(40),
  breed: z.string().max(100).optional().or(z.literal('')),
  date_of_birth: z.string().optional().or(z.literal('')),
  sex: z.string().optional().or(z.literal('')),
  weight_kg: z
    .string()
    .optional()
    .refine((v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 500), {
      message: 'Weight must be between 0 and 500 kg',
    }),
  allergies: z.string().optional().or(z.literal('')),
  medical_conditions: z.string().optional().or(z.literal('')),
  notes: z.string().optional().or(z.literal('')),
})

type PetFormValues = z.infer<typeof petSchema>

export function PetFormModal({
  open,
  onClose,
  pet,
}: {
  open: boolean
  onClose: () => void
  pet?: PetRead | null
}) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const isEdit = Boolean(pet)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PetFormValues>({
    resolver: zodResolver(petSchema),
    defaultValues: {
      name: '',
      species: 'DOG',
      breed: '',
      date_of_birth: '',
      sex: '',
      weight_kg: '',
      allergies: '',
      medical_conditions: '',
      notes: '',
    },
  })

  useEffect(() => {
    if (!open) return
    if (pet) {
      reset({
        name: pet.name,
        species: pet.species,
        breed: pet.breed ?? '',
        date_of_birth: pet.date_of_birth ?? '',
        sex: pet.sex ?? '',
        weight_kg: pet.weight_kg !== null ? String(pet.weight_kg) : '',
        allergies: pet.allergies ?? '',
        medical_conditions: pet.medical_conditions ?? '',
        notes: pet.notes ?? '',
      })
    } else {
      reset({
        name: '',
        species: 'DOG',
        breed: '',
        date_of_birth: '',
        sex: '',
        weight_kg: '',
        allergies: '',
        medical_conditions: '',
        notes: '',
      })
    }
  }, [open, pet, reset])

  const mutation = useMutation({
    mutationFn: (values: PetFormValues) => {
      const payload = {
        name: values.name,
        species: values.species,
        breed: values.breed || null,
        date_of_birth: values.date_of_birth || null,
        sex: values.sex || null,
        weight_kg: values.weight_kg ? Number(values.weight_kg) : null,
        allergies: values.allergies || null,
        medical_conditions: values.medical_conditions || null,
        notes: values.notes || null,
      }
      return pet ? api.updatePet(pet.id, payload) : api.createPet(payload)
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['pets'] })
      toast.success(
        isEdit ? `${saved.name}'s profile updated` : `${saved.name} added to your pets`,
        'Care details and allergies are now visible for bookings.',
      )
      onClose()
    },
    onError: (err) => {
      toast.error('Failed to save pet', err instanceof ApiError ? err.message : 'Unexpected error')
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${pet?.name}` : 'Add a New Pet'}
      subtitle="Keep breed, allergies, and medical notes accurate so care staff can handle your pet safely."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Pet Name" required error={errors.name?.message}>
            <Input {...register('name')} placeholder="e.g., Bruno" />
          </FormField>

          <FormField label="Species" required error={errors.species?.message}>
            <Select {...register('species')}>
              <option value="DOG">Dog</option>
              <option value="CAT">Cat</option>
              <option value="OTHER">Other</option>
            </Select>
          </FormField>

          <FormField label="Breed" error={errors.breed?.message}>
            <Input {...register('breed')} placeholder="e.g., Golden Retriever" />
          </FormField>

          <FormField label="Date of Birth" error={errors.date_of_birth?.message}>
            <Input type="date" {...register('date_of_birth')} />
          </FormField>

          <FormField label="Sex" error={errors.sex?.message}>
            <Select {...register('sex')}>
              <option value="">Not specified</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </Select>
          </FormField>

          <FormField label="Weight (kg)" error={errors.weight_kg?.message}>
            <Input type="number" step="0.1" {...register('weight_kg')} placeholder="e.g., 28.5" />
          </FormField>
        </div>

        <FormField label="Allergies" error={errors.allergies?.message}>
          <Input {...register('allergies')} placeholder="e.g., Chicken, scented shampoo" />
        </FormField>

        <FormField label="Medical Conditions" error={errors.medical_conditions?.message}>
          <Input
            {...register('medical_conditions')}
            placeholder="e.g., Sensitive ears, hip dysplasia"
          />
        </FormField>

        <FormField label="Care Notes" error={errors.notes?.message}>
          <Textarea
            {...register('notes')}
            placeholder="Temperament, favorite treats, handling preferences..."
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {isEdit ? 'Save Changes' : 'Add Pet'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
