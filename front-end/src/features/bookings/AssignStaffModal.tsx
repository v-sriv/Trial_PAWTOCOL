import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError, type BookingRead } from '../../api/types'
import { Alert, Button, FormField, Modal, Select } from '../../components/ui'
import { useToast } from '../../components/ui/ToastProvider'

export function AssignStaffModal({
  booking,
  onClose,
}: {
  booking: BookingRead | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [staffId, setStaffId] = useState('')

  const staffQuery = useQuery({
    queryKey: ['staff', { service_category: booking?.service.category }],
    queryFn: () =>
      api.listStaff({
        service_category: booking?.service.category,
        page_size: 100,
      }),
    enabled: Boolean(booking),
  })

  useEffect(() => {
    if (booking) {
      setStaffId(booking.staff?.id ?? '')
    }
  }, [booking])

  const mutation = useMutation({
    mutationFn: () => api.assignStaff(booking!.id, { staff_id: staffId }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['booking', booking?.id] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(
        'Staff assigned',
        `${updated.staff?.full_name} is now assigned to ${updated.pet.name}'s booking.`,
      )
      onClose()
    },
    onError: (err) => {
      toast.error(
        'Assignment conflict',
        err instanceof ApiError ? err.message : 'Unable to assign staff.',
      )
    },
  })

  return (
    <Modal
      open={Boolean(booking)}
      onClose={onClose}
      title="Assign Staff Member"
      subtitle={
        booking
          ? `${booking.pet.name} · ${booking.service.name} (${booking.service.category})`
          : ''
      }
    >
      <div className="space-y-4">
        {mutation.error instanceof ApiError && (
          <Alert tone="danger" title={mutation.error.code}>
            {mutation.error.message}
          </Alert>
        )}

        <FormField
          label="Qualified Staff Member"
          required
          hint="Only active staff qualified for this service category are listed. Overlap checks run automatically."
        >
          <Select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">Select a staff member...</option>
            {staffQuery.data?.items.map((s) => (
              <option key={s.user_id} value={s.user_id} disabled={!s.is_available}>
                {s.full_name} {s.title ? `— ${s.title}` : ''} {!s.is_available ? '(Unavailable)' : ''}
              </option>
            ))}
          </Select>
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!staffId}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Assign Staff
          </Button>
        </div>
      </div>
    </Modal>
  )
}
