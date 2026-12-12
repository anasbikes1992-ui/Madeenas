'use client'
import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { Users as UsersIcon, Plus, Pencil, Trash2, Eye, EyeOff, KeyRound, Shield } from 'lucide-react'
import { ALL_PERMISSIONS, permissionMatrix, AppRole, PermissionKey } from '@/lib/permissions'

interface Location {
  id: string
  name: string
  code: string
}

interface User {
  id: string
  name: string
  email: string
  role: string
  locationId?: string | null
  location?: { id: string; name: string }
  isActive: boolean
  createdAt: string
  permissions?: string[]
  useCustomPermissions?: boolean
}

const ROLES = [
  { value: 'SUPER_ADMIN', label: 'Super Admin', description: 'Full system access' },
  { value: 'ADMIN', label: 'Admin', description: 'Administrative access' },
  { value: 'MANAGER', label: 'Manager', description: 'Management operations' },
  { value: 'STORE_KEEPER', label: 'Store Keeper', description: 'Warehouse management' },
  { value: 'SHOP_STAFF', label: 'Shop Staff', description: 'Shop operations' },
  { value: 'FINANCE', label: 'Finance', description: 'Financial operations' },
  { value: 'CUSTOMER', label: 'Customer', description: 'Customer portal access' },
]

export default function UsersPage() {
  const { data: session } = useSession()
  const [users, setUsers] = useState<User[]>([])
  const [locations, setLocations] = useState<Location[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [resetUser, setResetUser] = useState<User | null>(null)
  const [permissionsUser, setPermissionsUser] = useState<User | null>(null)
  const [permissionsForm, setPermissionsForm] = useState<{useCustomPermissions: boolean, permissions: string[]}>({
    useCustomPermissions: false,
    permissions: []
  })
  const [resetPassword, setResetPassword] = useState('')
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [resettingPassword, setResettingPassword] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'STORE_KEEPER',
    locationId: ''
  })

  const [editForm, setEditForm] = useState({
    name: '',
    role: '',
    locationId: '',
    isActive: true
  })

  function showToast(message: string) {
    setToast(message)
    setTimeout(() => setToast(null), 5000)
  }

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    try {
      const [usersRes, locationsRes] = await Promise.all([
        fetch('/api/users'),
        fetch('/api/locations')
      ])
      
      if (usersRes.ok) {
        const data = await usersRes.json()
        setUsers(Array.isArray(data.users) ? data.users : [])
      }
      
      if (locationsRes.ok) {
        const data = await locationsRes.json()
        setLocations(Array.isArray(data) ? data : [])
      }
    } catch (error) {
      console.error('Failed to load data:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError(null)

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          locationId: form.locationId || null
        }),
      })

      if (res.ok) {
        setShowForm(false)
        setForm({ name: '', email: '', password: '', role: 'STORE_KEEPER', locationId: '' })
        await loadData()
        showToast('User created successfully!')
      } else {
        const data = await res.json()
        setFormError(data.error || 'Failed to create user')
      }
    } catch (error) {
      setFormError('Network error occurred')
    } finally {
      setSaving(false)
    }
  }

  function openEdit(user: User) {
    setEditUser(user)
    setEditForm({
      name: user.name,
      role: user.role,
      locationId: user.locationId || '',
      isActive: user.isActive
    })
    setFormError(null)
  }

  async function handleEdit(event: React.FormEvent) {
    event.preventDefault()
    if (!editUser) return
    
    setSaving(true)
    setFormError(null)

    try {
      const res = await fetch(`/api/users/${editUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...editForm,
          locationId: editForm.locationId || null
        }),
      })

      if (res.ok) {
        setEditUser(null)
        await loadData()
        showToast('User updated successfully!')
      } else {
        const data = await res.json()
        setFormError(data.error || 'Failed to update user')
      }
    } catch (error) {
      setFormError('Network error occurred')
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleActive(user: User) {
    if (!confirm(`${user.isActive ? 'Deactivate' : 'Activate'} ${user.name}?`)) return

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !user.isActive }),
      })

      if (res.ok) {
        await loadData()
        showToast(`User ${user.isActive ? 'deactivated' : 'activated'}`)
      }
    } catch (error) {
      console.error('Failed to toggle user status:', error)
    }
  }

  async function handleDelete(user: User) {
    if (!confirm(`Deactivate ${user.name}? This will prevent login but preserve data.`)) return

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'DELETE',
      })

      if (res.ok) {
        await loadData()
        showToast('User deactivated')
      }
    } catch (error) {
      console.error('Failed to deactivate user:', error)
    }
  }

  async function handleResetPassword(event: React.FormEvent) {
    event.preventDefault()
    if (!resetUser) return

    if (resetPassword.length < 7) {
      setFormError('Password must be at least 7 characters')
      return
    }

    if (resetPassword !== resetPasswordConfirm) {
      setFormError('Passwords do not match')
      return
    }

    setResettingPassword(true)
    setFormError(null)
    try {
      const res = await fetch(`/api/users/${resetUser.id}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: resetPassword }),
      })

      if (!res.ok) {
        const data = await res.json()
        setFormError(data.error || 'Failed to reset password')
        return
      }

      setResetUser(null)
      setResetPassword('')
      setResetPasswordConfirm('')
      showToast(`Password reset for ${resetUser.name}`)
    } catch (error) {
      setFormError('Network error occurred')
    } finally {
      setResettingPassword(false)
    }
  }

  async function handleUpdatePermissions(event: React.FormEvent) {
    event.preventDefault()
    if (!permissionsUser) return

    setSaving(true)
    setFormError(null)

    try {
      const res = await fetch(`/api/users/${permissionsUser.id}/permissions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(permissionsForm),
      })

      if (res.ok) {
        setPermissionsUser(null)
        await loadData()
        showToast('Permissions updated successfully!')
      } else {
        const data = await res.json()
        setFormError(data.error || 'Failed to update permissions')
      }
    } catch (error) {
      setFormError('Network error occurred')
    } finally {
      setSaving(false)
    }
  }

  const needsLocation = (role: string) => ['STORE_KEEPER', 'SHOP_STAFF'].includes(role)

  if (loading) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold mb-4">Users</h1>
        <p>Loading...</p>
      </div>
    )
  }

  return (
    <div className="p-8 space-y-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white">
            <UsersIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Users</h1>
            <p className="text-sm text-[var(--text-muted)]">{users.length} user accounts</p>
          </div>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-5 h-5" />
          Add User
        </button>
      </div>

      {/* Users Grid */}
      <div className="grid gap-4">
        {users.length === 0 ? (
          <div className="card text-center py-12 text-slate-400">No users found</div>
        ) : (
          users.map((user) => (
            <div key={user.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-[var(--text-primary)]">{user.name}</h3>
                    {!user.isActive && (
                      <span className="badge badge-gray flex items-center gap-1">
                        <EyeOff className="w-3 h-3" />
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--text-muted)] mb-1">{user.email}</p>
                  {user.location && (
                    <p className="text-sm text-slate-400">📍 {user.location.name}</p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="badge badge-blue">{user.role.replace('_', ' ')}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => openEdit(user)}
                      className="p-2 text-[var(--primary)] hover:bg-blue-50 rounded-lg transition-colors"
                      title="Edit user"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {session?.user?.role === 'SUPER_ADMIN' && user.id !== session?.user?.id && (
                      <>
                        <button
                          onClick={() => {
                            setPermissionsUser(user)
                            setPermissionsForm({
                              useCustomPermissions: user.useCustomPermissions || false,
                              permissions: user.permissions || []
                            })
                            setFormError(null)
                          }}
                          className="p-2 text-[var(--primary)] hover:bg-indigo-50 rounded-lg transition-colors"
                          title="Granular Permissions"
                        >
                          <Shield className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setResetUser(user)
                            setResetPassword('')
                            setResetPasswordConfirm('')
                            setFormError(null)
                          }}
                          className="p-2 text-violet-600 hover:bg-violet-50 rounded-lg transition-colors"
                          title="Reset password"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => handleToggleActive(user)}
                      className={`p-2 rounded-lg transition-colors ${
                        user.isActive 
                          ? 'text-orange-600 hover:bg-orange-50' 
                          : 'text-green-600 hover:bg-green-50'
                      }`}
                      title={user.isActive ? 'Deactivate' : 'Activate'}
                    >
                      {user.isActive ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    {user.id !== session?.user?.id && (
                      <button
                        onClick={() => handleDelete(user)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Deactivate user"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create User Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
          <div className="modal max-w-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Add New User</h2>
              <button onClick={() => setShowForm(false)} className="text-slate-400 text-2xl">&times;</button>
            </div>
            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {formError}
              </div>
            )}
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="label">Full Name *</label>
                  <input
                    required
                    className="input"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="John Doe"
                  />
                </div>
                <div className="form-group">
                  <label className="label">Email *</label>
                  <input
                    required
                    type="email"
                    className="input"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="john@example.com"
                  />
                </div>
              </div>
              
              <div className="form-group">
                <label className="label">Password *</label>
                <input
                  required
                  type="password"
                  className="input"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimum 7 characters"
                  minLength={7}
                />
                <p className="text-xs text-[var(--text-muted)] mt-1">At least 7 characters (stronger passwords recommended)</p>
              </div>

              <div className="form-group">
                <label className="label">Role *</label>
                <select
                  required
                  className="input"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  {ROLES.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label} - {role.description}
                    </option>
                  ))}
                </select>
              </div>

              {needsLocation(form.role) && (
                <div className="form-group">
                  <label className="label">Location *</label>
                  <select
                    required
                    className="input"
                    value={form.locationId}
                    onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                  >
                    <option value="">Select location</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center">
                  {saving ? 'Creating…' : 'Create User'}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setEditUser(null)}>
          <div className="modal max-w-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Edit User</h2>
              <button onClick={() => setEditUser(null)} className="text-slate-400 text-2xl">&times;</button>
            </div>
            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {formError}
              </div>
            )}
            <form onSubmit={handleEdit} className="space-y-4">
              <div className="form-group">
                <label className="label">Full Name *</label>
                <input
                  required
                  className="input"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="label">Email</label>
                <input
                  type="email"
                  className="input bg-[var(--surface-muted)]"
                  value={editUser.email}
                  disabled
                />
                <p className="text-xs text-[var(--text-muted)] mt-1">Email cannot be changed</p>
              </div>

              <div className="form-group">
                <label className="label">Role *</label>
                <select
                  required
                  className="input"
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                >
                  {ROLES.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label} - {role.description}
                    </option>
                  ))}
                </select>
              </div>

              {needsLocation(editForm.role) && (
                <div className="form-group">
                  <label className="label">Location *</label>
                  <select
                    required
                    className="input"
                    value={editForm.locationId}
                    onChange={(e) => setEditForm({ ...editForm, locationId: e.target.value })}
                  >
                    <option value="">Select location</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.isActive}
                    onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-[var(--text-secondary)]">Active (user can login)</span>
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center">
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
                <button type="button" onClick={() => setEditUser(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetUser && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setResetUser(null)}>
          <div className="modal max-w-lg">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Reset Password</h2>
              <button onClick={() => setResetUser(null)} className="text-slate-400 text-2xl">&times;</button>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-4">
              Set a new password for <span className="font-semibold text-[var(--text-primary)]">{resetUser.name}</span>.
            </p>
            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {formError}
              </div>
            )}
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="form-group">
                <label className="label">New Password *</label>
                <input
                  required
                  type="password"
                  minLength={7}
                  className="input"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Minimum 7 characters"
                />
              </div>
              <div className="form-group">
                <label className="label">Confirm Password *</label>
                <input
                  required
                  type="password"
                  minLength={7}
                  className="input"
                  value={resetPasswordConfirm}
                  onChange={(e) => setResetPasswordConfirm(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={resettingPassword} className="btn-primary flex-1 justify-center">
                  {resettingPassword ? 'Resetting…' : 'Reset Password'}
                </button>
                <button type="button" onClick={() => setResetUser(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permissions Modal */}
      {permissionsUser && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setPermissionsUser(null)}>
          <div className="modal max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[var(--primary)]" />
                  Granular Permissions
                </h2>
                <p className="text-sm text-[var(--text-muted)] mt-1">Manage access control for {permissionsUser.name}</p>
              </div>
              <button onClick={() => setPermissionsUser(null)} className="text-slate-400 text-2xl">&times;</button>
            </div>
            
            <form onSubmit={handleUpdatePermissions} className="space-y-6">
              <div className="bg-[var(--surface-muted)] p-4 rounded-xl border border-[var(--border)]">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={permissionsForm.useCustomPermissions}
                    onChange={(e) => {
                      // If turning ON, pre-fill with their base role permissions
                      const newUseCustom = e.target.checked;
                      setPermissionsForm(prev => ({
                        ...prev,
                        useCustomPermissions: newUseCustom,
                        permissions: newUseCustom && prev.permissions.length === 0 
                          ? ALL_PERMISSIONS.filter(p => permissionMatrix[p]?.includes(permissionsUser.role as AppRole))
                          : prev.permissions
                      }))
                    }}
                    className="w-5 h-5 text-[var(--primary)] rounded"
                  />
                  <div>
                    <span className="font-semibold text-[var(--text-primary)] block">Override Default Role Permissions</span>
                    <span className="text-sm text-[var(--text-muted)]">If checked, this user's permissions will ignore their role matrix and use exactly what is checked below.</span>
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {['users', 'products', 'inventory', 'stock', 'sales', 'locations', 'suppliers', 'categories', 'reports', 'customerOrders', 'settings'].map(group => {
                  const groupPerms = ALL_PERMISSIONS.filter(p => p.startsWith(group + '.'));
                  if (groupPerms.length === 0) return null;
                  
                  return (
                    <div key={group} className="border border-[var(--border)] rounded-xl overflow-hidden">
                      <div className="bg-[var(--surface-muted)] px-4 py-2 border-b border-[var(--border)] font-semibold text-[var(--text-secondary)] capitalize">
                        {group.replace(/([A-Z])/g, ' $1').trim()}
                      </div>
                      <div className="p-4 space-y-3">
                        {groupPerms.map(perm => {
                          // Determine if it should be checked
                          let isChecked = false;
                          if (permissionsForm.useCustomPermissions) {
                            isChecked = permissionsForm.permissions.includes(perm);
                          } else {
                            isChecked = permissionMatrix[perm]?.includes(permissionsUser.role as AppRole) || false;
                          }

                          return (
                            <label key={perm} className={`flex items-center gap-3 ${permissionsForm.useCustomPermissions ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'}`}>
                              <input
                                type="checkbox"
                                disabled={!permissionsForm.useCustomPermissions}
                                checked={isChecked}
                                onChange={(e) => {
                                  if (!permissionsForm.useCustomPermissions) return;
                                  const checked = e.target.checked;
                                  setPermissionsForm(prev => ({
                                    ...prev,
                                    permissions: checked 
                                      ? [...prev.permissions, perm]
                                      : prev.permissions.filter(p => p !== perm)
                                  }))
                                }}
                                className="w-4 h-4 text-[var(--primary)] rounded"
                              />
                              <span className="text-sm text-[var(--text-secondary)]">{perm.split('.')[1]}</span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex gap-3 pt-4 border-t border-[var(--border)] sticky bottom-0 bg-[var(--surface)] p-4 -mx-6 -mb-6 rounded-b-xl shadow-[0_-10px_10px_-10px_rgba(0,0,0,0.05)]">
                <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center">
                  {saving ? 'Saving…' : 'Save Permissions'}
                </button>
                <button type="button" onClick={() => setPermissionsUser(null)} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg fade-in">
          {toast}
        </div>
      )}
    </div>
  )
}
