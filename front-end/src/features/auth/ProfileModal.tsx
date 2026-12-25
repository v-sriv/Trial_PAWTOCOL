import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError } from '../../api/types'
import { Button, FormField, Input, Modal } from '../../components/ui'
import { useToast } from '../../components/ui/ToastProvider'
import { useAuth } from './AuthContext'

const profileSchema = z.object({
  full_name: z.string().min(2, 'Full name must be at least 2 characters').max(120),
  phone: z.string().max(20, 'Phone must be 20 characters or fewer').optional().or(z.literal('')),
})

type ProfileFormValues = z.infer<typeof profileSchema>

export function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, refreshUser } = useAuth()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: user?.full_name ?? '',
      phone: user?.phone ?? '',
    },
  })

  useEffect(() => {
    if (open && user) {
      reset({
        full_name: user.full_name,
        phone: user.phone ?? '',
      })
    }
  }, [open, user, reset])

  const mutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      api.updateMe({
        full_name: values.full_name,
        phone: values.phone ? values.phone : null,
      }),
    onSuccess: async () => {
      await refreshUser()
      toast.success('Profile updated', 'Your contact details have been saved.')
      onClose()
    },
    onError: (err) => {
      toast.error('Could not update profile', err instanceof ApiError ? err.message : 'Unexpected error')
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Account Profile"
      subtitle="Update your name and phone number. Role and email are managed by the system."
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        <FormField label="Email">
          <Input value={user?.email ?? ''} disabled />
        </FormField>

        <FormField label="Role">
          <Input value={user?.role ?? ''} disabled />
        </FormField>

        <FormField label="Full Name" required error={errors.full_name?.message}>
          <Input {...register('full_name')} placeholder="Your full name" />
        </FormField>

        <FormField label="Phone" error={errors.phone?.message}>
          <Input {...register('phone')} placeholder="+91 98200 00000" />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  )
}
