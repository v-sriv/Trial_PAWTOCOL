import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError } from '../../api/types'
import { Button, FormField, Input, Modal, Textarea } from '../../components/ui'
import { useToast } from '../../components/ui/ToastProvider'
import { toLocalDateInputValue } from '../../lib/format'

const vaccinationSchema = z
  .object({
    vaccination_name: z.string().min(1, 'Vaccination name is required').max(120),
    administered_on: z.string().min(1, 'Administered date is required'),
    next_due_on: z.string().optional().or(z.literal('')),
    veterinarian_notes: z.string().optional().or(z.literal('')),
  })
  .refine(
    (data) => !data.next_due_on || data.next_due_on >= data.administered_on,
    {
      message: 'Next due date cannot be earlier than administered date',
      path: ['next_due_on'],
    },
  )

type VaccinationFormValues = z.infer<typeof vaccinationSchema>

export function VaccinationModal({
  open,
  onClose,
  petId,
  petName,
  defaultVaccineName,
}: {
  open: boolean
  onClose: () => void
  petId: string
  petName: string
  defaultVaccineName?: string
}) {
  const queryClient = useQueryClient()
  const toast = useToast()

  const nextYear = new Date()
  nextYear.setFullYear(nextYear.getFullYear() + 1)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VaccinationFormValues>({
    resolver: zodResolver(vaccinationSchema),
    defaultValues: {
      vaccination_name: defaultVaccineName ?? 'Rabies',
      administered_on: toLocalDateInputValue(),
      next_due_on: toLocalDateInputValue(nextYear),
      veterinarian_notes: '',
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        vaccination_name: defaultVaccineName ?? 'Rabies',
        administered_on: toLocalDateInputValue(),
        next_due_on: toLocalDateInputValue(nextYear),
        veterinarian_notes: '',
      })
    }
  }, [open, defaultVaccineName, reset])

  const mutation = useMutation({
    mutationFn: (values: VaccinationFormValues) =>
      api.createPetVaccination(petId, {
        vaccination_name: values.vaccination_name,
        administered_on: values.administered_on,
        next_due_on: values.next_due_on || null,
        veterinarian_notes: values.veterinarian_notes || null,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['vaccinations'] })
      queryClient.invalidateQueries({ queryKey: ['pet-vaccinations', petId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(
        `${created.vaccination_name} recorded for ${petName}`,
        'Vaccination eligibility has been updated immediately.',
      )
      onClose()
    },
    onError: (err) => {
      toast.error(
        'Could not record vaccination',
        err instanceof ApiError ? err.message : 'Unexpected error',
      )
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Record Vaccination — ${petName}`}
      subtitle="Authorized staff & admin vaccination log. Mandatory for daycare check-in: Rabies, DHPP."
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        <FormField label="Vaccination Name" required error={errors.vaccination_name?.message}>
          <Input
            {...register('vaccination_name')}
            list="common-vaccines"
            placeholder="e.g., Rabies, DHPP, FVRCP"
          />
          <datalist id="common-vaccines">
            <option value="Rabies" />
            <option value="DHPP" />
            <option value="Bordetella" />
            <option value="FVRCP" />
          </datalist>
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Administered On" required error={errors.administered_on?.message}>
            <Input type="date" {...register('administered_on')} />
          </FormField>

          <FormField label="Next Due On" error={errors.next_due_on?.message}>
            <Input type="date" {...register('next_due_on')} />
          </FormField>
        </div>

        <FormField label="Veterinarian Notes" error={errors.veterinarian_notes?.message}>
          <Textarea
            {...register('veterinarian_notes')}
            placeholder="Batch/lot info, clinic name, booster notes..."
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Save Vaccination Record
          </Button>
        </div>
      </form>
    </Modal>
  )
}
