import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import {
  ApiError,
  type LocationRead,
  type ServiceCategory,
  type ServiceRead,
  type ServiceVariantRef,
} from '../../api/types'
import { Button, FormField, Input, Modal, Select, Textarea } from '../../components/ui'
import { useToast } from '../../components/ui/ToastProvider'
import { paiseToRupees, rupeesToPaise } from '../../lib/format'

// --- 1. Service Modal ---
const serviceSchema = z.object({
  name: z.string().min(2, 'Name is required').max(120),
  category: z.enum(['GROOMING', 'DAYCARE', 'WELLNESS']),
  description: z.string().optional().or(z.literal('')),
  base_price_rupees: z
    .string()
    .refine((v) => v !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0, {
      message: 'Valid price required',
    }),
  duration_minutes: z
    .string()
    .refine((v) => v !== '' && !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: 'Duration must be > 0 min',
    }),
  is_active: z.boolean(),
})

type ServiceFormValues = z.infer<typeof serviceSchema>

export function ServiceFormModal({
  open,
  onClose,
  service,
  locations,
}: {
  open: boolean
  onClose: () => void
  service?: ServiceRead | null
  locations: LocationRead[]
}) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [selectedLocIds, setSelectedLocIds] = useState<string[]>([])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      name: '',
      category: 'GROOMING',
      description: '',
      base_price_rupees: '1000',
      duration_minutes: '60',
      is_active: true,
    },
  })

  useEffect(() => {
    if (!open) return
    if (service) {
      reset({
        name: service.name,
        category: service.category,
        description: service.description ?? '',
        base_price_rupees: String(paiseToRupees(service.base_price_paise)),
        duration_minutes: String(service.duration_minutes),
        is_active: service.is_active,
      })
      setSelectedLocIds(service.locations.map((l) => l.id))
    } else {
      reset({
        name: '',
        category: 'GROOMING',
        description: '',
        base_price_rupees: '1000',
        duration_minutes: '60',
        is_active: true,
      })
      setSelectedLocIds(locations.filter((l) => l.is_active).map((l) => l.id))
    }
  }, [open, service, locations, reset])

  const toggleLoc = (id: string) => {
    setSelectedLocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const mutation = useMutation({
    mutationFn: (values: ServiceFormValues) => {
      const payload = {
        name: values.name,
        category: values.category as ServiceCategory,
        description: values.description || null,
        base_price_paise: rupeesToPaise(Number(values.base_price_rupees)),
        duration_minutes: Number(values.duration_minutes),
        location_ids: selectedLocIds,
        is_active: values.is_active,
      }
      return service ? api.updateService(service.id, payload) : api.createService(payload)
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      toast.success(service ? `${saved.name} updated` : `${saved.name} created`)
      onClose()
    },
    onError: (err) => {
      toast.error('Failed to save service', err instanceof ApiError ? err.message : 'Error')
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={service ? `Edit ${service.name}` : 'Create Service'}
      subtitle="Configure pricing (stored in paise), base duration, and offered locations."
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        <FormField label="Service Name" required error={errors.name?.message}>
          <Input {...register('name')} placeholder="e.g., Full Spa Grooming" />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Category" required error={errors.category?.message}>
            <Select {...register('category')}>
              <option value="GROOMING">Grooming</option>
              <option value="DAYCARE">Daycare</option>
              <option value="WELLNESS">Wellness</option>
            </Select>
          </FormField>

          <FormField label="Base Price (₹)" required error={errors.base_price_rupees?.message}>
            <Input type="number" step="0.01" {...register('base_price_rupees')} />
          </FormField>

          <FormField label="Duration (min)" required error={errors.duration_minutes?.message}>
            <Input type="number" {...register('duration_minutes')} />
          </FormField>
        </div>

        <FormField label="Description" error={errors.description?.message}>
          <Textarea {...register('description')} placeholder="What's included in this service?" />
        </FormField>

        <FormField label="Offered At Locations">
          <div className="flex flex-wrap gap-2">
            {locations.map((loc) => {
              const checked = selectedLocIds.includes(loc.id)
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => toggleLoc(loc.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    checked
                      ? 'border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                      : 'border-[#DDD4C8] bg-white text-[#615950]'
                  }`}
                >
                  {loc.name}
                </button>
              )
            })}
          </div>
        </FormField>

        <label className="flex items-center gap-2 text-sm text-[#1E1B18] cursor-pointer">
          <input type="checkbox" {...register('is_active')} className="rounded accent-[#0F5C52]" />
          Service is active and bookable by customers
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {service ? 'Save Service' : 'Create Service'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// --- 2. Variant Modal ---
const variantSchema = z.object({
  name: z.string().min(1, 'Variant name required').max(100),
  additional_price_rupees: z
    .string()
    .refine((v) => v !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0, {
      message: 'Must be 0 or greater',
    }),
  duration_delta_minutes: z
    .string()
    .refine((v) => v !== '' && !Number.isNaN(Number(v)), {
      message: 'Valid integer required',
    }),
})

type VariantFormValues = z.infer<typeof variantSchema>

export function VariantFormModal({
  open,
  onClose,
  service,
  variant,
}: {
  open: boolean
  onClose: () => void
  service: ServiceRead | null
  variant?: ServiceVariantRef | null
}) {
  const queryClient = useQueryClient()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VariantFormValues>({
    resolver: zodResolver(variantSchema),
    defaultValues: { name: '', additional_price_rupees: '0', duration_delta_minutes: '0' },
  })

  useEffect(() => {
    if (!open) return
    if (variant) {
      reset({
        name: variant.name,
        additional_price_rupees: String(paiseToRupees(variant.additional_price_paise)),
        duration_delta_minutes: String(variant.duration_delta_minutes),
      })
    } else {
      reset({ name: '', additional_price_rupees: '0', duration_delta_minutes: '0' })
    }
  }, [open, variant, reset])

  const mutation = useMutation({
    mutationFn: (values: VariantFormValues) => {
      const payload = {
        name: values.name,
        additional_price_paise: rupeesToPaise(Number(values.additional_price_rupees)),
        duration_delta_minutes: Number(values.duration_delta_minutes),
      }
      return variant
        ? api.updateVariant(variant.id, payload)
        : api.createVariant(service!.id, payload)
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      toast.success(variant ? `Variant "${saved.name}" updated` : `Variant "${saved.name}" added`)
      onClose()
    },
    onError: (err) => {
      toast.error('Failed to save variant', err instanceof ApiError ? err.message : 'Error')
    },
  })

  return (
    <Modal
      open={open && Boolean(service)}
      onClose={onClose}
      title={variant ? 'Edit Service Variant' : `Add Variant to ${service?.name}`}
      subtitle="Variants adjust price and duration relative to the base service."
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        <FormField label="Variant Name" required error={errors.name?.message}>
          <Input {...register('name')} placeholder="e.g., Large breed, Full Day" />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Additional Price (₹)"
            required
            error={errors.additional_price_rupees?.message}
          >
            <Input type="number" step="0.01" {...register('additional_price_rupees')} />
          </FormField>

          <FormField
            label="Duration Delta (min)"
            required
            error={errors.duration_delta_minutes?.message}
            hint="Use negative or positive minutes"
          >
            <Input type="number" {...register('duration_delta_minutes')} />
          </FormField>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {variant ? 'Save Variant' : 'Add Variant'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// --- 3. Location Modal ---
const locationSchema = z.object({
  name: z.string().min(2, 'Location name is required').max(120),
  address: z.string().min(4, 'Address is required'),
  city: z.string().min(2, 'City is required').max(100),
  timezone: z.string().min(2).max(64),
  is_active: z.boolean(),
})

type LocationFormValues = z.infer<typeof locationSchema>

export function LocationFormModal({
  open,
  onClose,
  location,
}: {
  open: boolean
  onClose: () => void
  location?: LocationRead | null
}) {
  const queryClient = useQueryClient()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LocationFormValues>({
    resolver: zodResolver(locationSchema),
    defaultValues: {
      name: '',
      address: '',
      city: '',
      timezone: 'Asia/Kolkata',
      is_active: true,
    },
  })

  useEffect(() => {
    if (!open) return
    if (location) {
      reset({
        name: location.name,
        address: location.address,
        city: location.city,
        timezone: location.timezone,
        is_active: location.is_active,
      })
    } else {
      reset({ name: '', address: '', city: '', timezone: 'Asia/Kolkata', is_active: true })
    }
  }, [open, location, reset])

  const mutation = useMutation({
    mutationFn: (values: LocationFormValues) =>
      location
        ? api.updateLocation(location.id, values)
        : api.createLocation({
            name: values.name,
            address: values.address,
            city: values.city,
            timezone: values.timezone,
          }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['locations'] })
      toast.success(location ? `${saved.name} updated` : `${saved.name} added`)
      onClose()
    },
    onError: (err) => {
      toast.error('Failed to save location', err instanceof ApiError ? err.message : 'Error')
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={location ? `Edit ${location.name}` : 'Add Location'}
      subtitle="Multi-location centers for grooming, daycare, and wellness."
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        <FormField label="Location Name" required error={errors.name?.message}>
          <Input {...register('name')} placeholder="e.g., Bengaluru Indiranagar" />
        </FormField>

        <FormField label="Address" required error={errors.address?.message}>
          <Input {...register('address')} placeholder="Street address and landmark" />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="City" required error={errors.city?.message}>
            <Input {...register('city')} placeholder="e.g., Bengaluru" />
          </FormField>

          <FormField label="Timezone" required error={errors.timezone?.message}>
            <Input {...register('timezone')} />
          </FormField>
        </div>

        {location && (
          <label className="flex items-center gap-2 text-sm text-[#1E1B18] cursor-pointer">
            <input type="checkbox" {...register('is_active')} className="rounded accent-[#0F5C52]" />
            Location is active
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {location ? 'Save Changes' : 'Add Location'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// --- 4. Staff Modal ---
const staffSchema = z.object({
  full_name: z.string().min(2, 'Full name required').max(120),
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Temporary password must be at least 8 characters'),
  phone: z.string().max(20).optional().or(z.literal('')),
  title: z.string().max(100).optional().or(z.literal('')),
})

type StaffFormValues = z.infer<typeof staffSchema>

const ALL_CATEGORIES: ServiceCategory[] = ['GROOMING', 'DAYCARE', 'WELLNESS']

export function StaffFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [categories, setCategories] = useState<ServiceCategory[]>(['GROOMING'])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StaffFormValues>({
    resolver: zodResolver(staffSchema),
    defaultValues: { full_name: '', email: '', password: '', phone: '', title: '' },
  })

  useEffect(() => {
    if (open) {
      reset({ full_name: '', email: '', password: '', phone: '', title: '' })
      setCategories(['GROOMING'])
    }
  }, [open, reset])

  const toggleCategory = (cat: ServiceCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    )
  }

  const mutation = useMutation({
    mutationFn: (values: StaffFormValues) =>
      api.createStaff({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        phone: values.phone || null,
        title: values.title || null,
        service_categories: categories,
        is_available: true,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['staff'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(`Staff account created for ${created.full_name}`, 'Role assigned as STAFF.')
      onClose()
    },
    onError: (err) => {
      toast.error('Failed to create staff', err instanceof ApiError ? err.message : 'Error')
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Staff Member"
      subtitle="Creates a STAFF login with capability tags. Role is enforced server-side."
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Full Name" required error={errors.full_name?.message}>
            <Input {...register('full_name')} placeholder="e.g., Kabir Joshi" />
          </FormField>

          <FormField label="Title" error={errors.title?.message}>
            <Input {...register('title')} placeholder="e.g., Pet Stylist" />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Work Email" required error={errors.email?.message}>
            <Input type="email" {...register('email')} placeholder="kabir@pawtocol.in" />
          </FormField>

          <FormField label="Phone" error={errors.phone?.message}>
            <Input {...register('phone')} placeholder="+91 98200 10099" />
          </FormField>
        </div>

        <FormField
          label="Temporary Password"
          required
          error={errors.password?.message}
          hint="Minimum 8 characters"
        >
          <Input type="password" {...register('password')} placeholder="••••••••" />
        </FormField>

        <FormField label="Service Capabilities">
          <div className="flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((cat) => {
              const active = categories.includes(cat)
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                      : 'border-[#DDD4C8] bg-white text-[#615950]'
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Create Staff Account
          </Button>
        </div>
      </form>
    </Modal>
  )
}
