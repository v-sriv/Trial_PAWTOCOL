import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError, type BookingRead } from '../../api/types'
import { Alert, Button, FormField, Input, Modal } from '../../components/ui'
import { useToast } from '../../components/ui/ToastProvider'
import { localDateTimeToUtcIso, toLocalDateTimeInputValue } from '../../lib/format'

const rescheduleSchema = z.object({
  starts_at: z.string().min(1, 'New start date & time is required'),
})

type RescheduleFormValues = z.infer<typeof rescheduleSchema>

export function RescheduleModal({
  booking,
  onClose,
}: {
  booking: BookingRead | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RescheduleFormValues>({
    resolver: zodResolver(rescheduleSchema),
    defaultValues: { starts_at: '' },
  })

  useEffect(() => {
    if (booking) {
      reset({ starts_at: toLocalDateTimeInputValue(booking.starts_at) })
    }
  }, [booking, reset])

  const mutation = useMutation({
    mutationFn: (values: RescheduleFormValues) =>
      api.rescheduleBooking(booking!.id, {
        starts_at: localDateTimeToUtcIso(values.starts_at),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['booking', booking?.id] })
      toast.success('Booking rescheduled', 'End time and staff/pet availability verified.')
      onClose()
    },
    onError: (err) => {
      toast.error(
        'Reschedule blocked',
        err instanceof ApiError ? err.message : 'Unable to reschedule booking.',
      )
    },
  })

  return (
    <Modal
      open={Boolean(booking)}
      onClose={onClose}
      title="Reschedule Booking"
      subtitle={
        booking ? `${booking.pet.name} · ${booking.service.name} (${booking.location.name})` : ''
      }
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        {mutation.error instanceof ApiError && (
          <Alert tone="danger" title={mutation.error.code}>
            {mutation.error.message}
          </Alert>
        )}

        <FormField
          label="New Start Date & Time (Local)"
          required
          error={errors.starts_at?.message}
          hint="End time is automatically recalculated from the service & variant duration."
        >
          <Input type="datetime-local" {...register('starts_at')} />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Confirm New Slot
          </Button>
        </div>
      </form>
    </Modal>
  )
}
