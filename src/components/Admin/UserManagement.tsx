import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { User, Building, Mail, Phone, CheckCircle, XCircle, Loader2, Search, RefreshCw, Key, Trash2, MapPin, X, Plus, Edit2, Save } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Footer from '../Footer';
import CustomerSpendReports from './CustomerSpendReports';

interface Profile {
  id: string;
  company_name: string;
  customer_name: string;
  email: string;
  phone: string | null;
  is_admin: boolean;
  created_at: string;
  total_meters_ordered?: number;
}

interface SavedAddress {
  id: string;
  user_id: string;
  address_name: string;
  name: string;
  company: string;
  address_line_1: string;
  address_line_2: string | null;
  city: string;
  postal_code: string;
  country: string;
  is_default: boolean;
}

const UserManagement: React.FC = () => {
  const { profile: currentUserProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'users' | 'reports'>('users');
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [resettingPasswordForUser, setResettingPasswordForUser] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  const [passwordModal, setPasswordModal] = useState<{ open: boolean; user: Profile | null }>({ open: false, user: null });
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [addressModal, setAddressModal] = useState<{ open: boolean; user: Profile | null }>({ open: false, user: null });
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [newAddress, setNewAddress] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const toggleAdminStatus = async (userId: string, currentStatus: boolean) => {
    if (!currentUserProfile?.is_admin) {
      setError('You do not have permission to perform this action.');
      return;
    }
    if (userId === currentUserProfile?.id && currentStatus === true) {
      setError('You cannot revoke your own admin status.');
      return;
    }

    if (!window.confirm(`Are you sure you want to ${currentStatus ? 'revoke admin status from' : 'grant admin status to'} this user?`)) {
      return;
    }

    setUpdatingUserId(userId);
    setError('');
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_admin: !currentStatus, updated_at: new Date().toISOString() })
        .eq('id', userId);

      if (error) throw error;

      setUsers(prevUsers =>
        prevUsers.map(user =>
          user.id === userId ? { ...user, is_admin: !currentStatus } : user
        )
      );
      setSuccessMessage(`Admin status ${currentStatus ? 'revoked' : 'granted'} successfully`);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update admin status');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const sendPasswordResetEmail = async (userEmail: string, userId: string) => {
    if (!currentUserProfile?.is_admin) {
      setError('You do not have permission to perform this action.');
      return;
    }
    if (!window.confirm(`Are you sure you want to send a password reset email to ${userEmail}?`)) {
      return;
    }

    setResettingPasswordForUser(userId);
    setError('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(userEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw error;
      setSuccessMessage(`Password reset email sent to ${userEmail}`);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to send password reset email');
    } finally {
      setResettingPasswordForUser(null);
    }
  };

  const deleteUser = async (user: Profile) => {
    if (!currentUserProfile?.is_admin) {
      setError('You do not have permission to perform this action.');
      return;
    }
    if (user.id === currentUserProfile?.id) {
      setError('You cannot delete your own account.');
      return;
    }

    if (!window.confirm(`Are you sure you want to permanently delete ${user.customer_name} (${user.email})? This action cannot be undone and will remove all their data.`)) {
      return;
    }

    setDeletingUserId(user.id);
    setError('');
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-operations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'deleteUser', targetUserId: user.id }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to delete user');

      setUsers(prevUsers => prevUsers.filter(u => u.id !== user.id));
      setSuccessMessage(`User ${user.email} deleted successfully`);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to delete user');
    } finally {
      setDeletingUserId(null);
    }
  };

  const openPasswordModal = (user: Profile) => {
    setPasswordModal({ open: true, user });
    setNewPassword('');
    setConfirmPassword('');
  };

  const closePasswordModal = () => {
    setPasswordModal({ open: false, user: null });
    setNewPassword('');
    setConfirmPassword('');
  };

  const handleChangePassword = async () => {
    if (!passwordModal.user) return;

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setChangingPassword(true);
    setError('');
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-operations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'changePassword',
          targetUserId: passwordModal.user.id,
          newPassword: newPassword,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to change password');

      setSuccessMessage(`Password changed successfully for ${passwordModal.user.email}`);
      setTimeout(() => setSuccessMessage(''), 3000);
      closePasswordModal();
    } catch (err: any) {
      setError(err.message || 'Failed to change password');
    } finally {
      setChangingPassword(false);
    }
  };

  const openAddressModal = async (user: Profile) => {
    setAddressModal({ open: true, user });
    setLoadingAddresses(true);
    setAddresses([]);
    setEditingAddress(null);
    setNewAddress(false);

    try {
      const { data, error } = await supabase
        .from('saved_addresses')
        .select('*')
        .eq('user_id', user.id)
        .order('is_default', { ascending: false });

      if (error) throw error;
      setAddresses(data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch addresses');
    } finally {
      setLoadingAddresses(false);
    }
  };

  const closeAddressModal = () => {
    setAddressModal({ open: false, user: null });
    setAddresses([]);
    setEditingAddress(null);
    setNewAddress(false);
  };

  const startEditAddress = (address: SavedAddress) => {
    setEditingAddress({ ...address });
    setNewAddress(false);
  };

  const startNewAddress = () => {
    if (!addressModal.user) return;
    setEditingAddress({
      id: '',
      user_id: addressModal.user.id,
      address_name: '',
      name: '',
      company: '',
      address_line_1: '',
      address_line_2: '',
      city: '',
      postal_code: '',
      country: 'United Kingdom',
      is_default: addresses.length === 0,
    });
    setNewAddress(true);
  };

  const cancelEditAddress = () => {
    setEditingAddress(null);
    setNewAddress(false);
  };

  const saveAddress = async () => {
    if (!editingAddress || !addressModal.user) return;

    if (!editingAddress.address_name || !editingAddress.name || !editingAddress.address_line_1 || !editingAddress.city || !editingAddress.postal_code) {
      setError('Please fill in all required fields');
      return;
    }

    setSavingAddress(true);
    setError('');

    try {
      if (newAddress) {
        const { data, error } = await supabase
          .from('saved_addresses')
          .insert({
            user_id: editingAddress.user_id,
            address_name: editingAddress.address_name,
            name: editingAddress.name,
            company: editingAddress.company,
            address_line_1: editingAddress.address_line_1,
            address_line_2: editingAddress.address_line_2,
            city: editingAddress.city,
            postal_code: editingAddress.postal_code,
            country: editingAddress.country,
            is_default: editingAddress.is_default,
          })
          .select()
          .single();

        if (error) throw error;
        setAddresses([...addresses, data]);
      } else {
        const { error } = await supabase
          .from('saved_addresses')
          .update({
            address_name: editingAddress.address_name,
            name: editingAddress.name,
            company: editingAddress.company,
            address_line_1: editingAddress.address_line_1,
            address_line_2: editingAddress.address_line_2,
            city: editingAddress.city,
            postal_code: editingAddress.postal_code,
            country: editingAddress.country,
            is_default: editingAddress.is_default,
          })
          .eq('id', editingAddress.id);

        if (error) throw error;
        setAddresses(addresses.map(a => a.id === editingAddress.id ? editingAddress : a));
      }

      setSuccessMessage('Address saved successfully');
      setTimeout(() => setSuccessMessage(''), 3000);
      setEditingAddress(null);
      setNewAddress(false);
    } catch (err: any) {
      setError(err.message || 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const deleteAddress = async (addressId: string) => {
    if (!window.confirm('Are you sure you want to delete this address?')) return;

    try {
      const { error } = await supabase
        .from('saved_addresses')
        .delete()
        .eq('id', addressId);

      if (error) throw error;
      setAddresses(addresses.filter(a => a.id !== addressId));
      setSuccessMessage('Address deleted successfully');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to delete address');
    }
  };

  const filteredUsers = users.filter(user =>
    user.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <>
      <div className="space-y-8">
        {loading && (
          <div className="bg-white shadow-lg rounded-lg p-12">
            <div className="flex items-center justify-center">
              <div className="text-center">
                <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading users...</p>
              </div>
            </div>
          </div>
        )}

        {!loading && (
          <>
            <div className="bg-white shadow-lg rounded-lg overflow-hidden">
              <div className="px-8 py-6 text-white" style={{ background: 'linear-gradient(to right, #000000, #000000)' }}>
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-3xl font-bold">User Management</h1>
                    <p className="text-gray-100 mt-1">Manage user accounts, passwords, and addresses</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold">{filteredUsers.length}</div>
                    <div className="text-gray-100 text-sm">
                      {filteredUsers.length === 1 ? 'User' : 'Users'} Found
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-b">
                <div className="flex">
                  <button
                    onClick={() => setActiveTab('users')}
                    className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
                      activeTab === 'users'
                        ? 'bg-white text-gray-900 border-b-2 border-black'
                        : 'bg-gray-50 text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    User Management
                  </button>
                  <button
                    onClick={() => setActiveTab('reports')}
                    className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
                      activeTab === 'reports'
                        ? 'bg-white text-gray-900 border-b-2 border-black'
                        : 'bg-gray-50 text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Spend Reports
                  </button>
                </div>
              </div>

              {activeTab === 'users' && (
                <div className="px-8 py-6 bg-gray-50 border-b">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0 md:space-x-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by name or email..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-full sm:w-64"
                    />
                  </div>
                  <button
                    onClick={fetchUsers}
                    className="flex items-center space-x-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Refresh Users</span>
                  </button>
                </div>
                </div>
              )}
            </div>

            {activeTab === 'users' && error && (
              <div className="bg-red-50 border border-red-200 text-red-600 px-6 py-4 rounded-lg">
                {error}
              </div>
            )}

            {activeTab === 'users' && successMessage && (
              <div className="bg-green-50 border border-green-200 text-green-600 px-6 py-4 rounded-lg">
                {successMessage}
              </div>
            )}

            {activeTab === 'users' && (filteredUsers.length === 0 ? (
              <div className="bg-white shadow-lg rounded-lg p-12">
                <div className="text-center">
                  <User className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Users Found</h3>
                  <p className="text-gray-600">No users match your current search criteria.</p>
                </div>
              </div>
            ) : (
              <div className="bg-white shadow-lg rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          User
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Company
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredUsers.map((user) => (
                        <tr key={user.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center">
                                <User className="h-5 w-5 text-gray-500" />
                              </div>
                              <div className="ml-4">
                                <div className="text-sm font-medium text-gray-900">{user.customer_name || 'No Name'}</div>
                                <div className="text-sm text-gray-500 flex items-center">
                                  <Mail className="h-3 w-3 mr-1" />{user.email}
                                </div>
                                {user.phone && (
                                  <div className="text-xs text-gray-500 flex items-center">
                                    <Phone className="h-3 w-3 mr-1" />{user.phone}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900 flex items-center">
                              <Building className="h-4 w-4 mr-2 text-gray-400" />
                              {user.company_name || 'No Company'}
                            </div>
                            {user.total_meters_ordered !== undefined && user.total_meters_ordered > 0 && (
                              <div className="text-xs text-gray-500 mt-1">
                                {user.total_meters_ordered.toFixed(2)}m ordered
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                              user.is_admin ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                            }`}>
                              {user.is_admin ? 'Admin' : 'User'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => toggleAdminStatus(user.id, user.is_admin)}
                                disabled={updatingUserId === user.id || user.id === currentUserProfile?.id}
                                className={`inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded shadow-sm text-white ${
                                  user.is_admin ? 'bg-orange-500 hover:bg-orange-600' : 'bg-green-600 hover:bg-green-700'
                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                                title={user.is_admin ? 'Revoke Admin' : 'Grant Admin'}
                              >
                                {updatingUserId === user.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : user.is_admin ? (
                                  <XCircle className="h-3.5 w-3.5" />
                                ) : (
                                  <CheckCircle className="h-3.5 w-3.5" />
                                )}
                              </button>

                              <button
                                onClick={() => openPasswordModal(user)}
                                className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-blue-600 hover:bg-blue-700"
                                title="Change Password"
                              >
                                <Key className="h-3.5 w-3.5" />
                              </button>

                              <button
                                onClick={() => openAddressModal(user)}
                                className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-teal-600 hover:bg-teal-700"
                                title="Manage Addresses"
                              >
                                <MapPin className="h-3.5 w-3.5" />
                              </button>

                              <button
                                onClick={() => deleteUser(user)}
                                disabled={deletingUserId === user.id || user.id === currentUserProfile?.id}
                                className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Delete User"
                              >
                                {deletingUserId === user.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}

            {activeTab === 'reports' && (
              <div className="p-8">
                <CustomerSpendReports />
              </div>
            )}
          </>
        )}
      </div>

      {passwordModal.open && passwordModal.user && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold">Change Password</h3>
              <button onClick={closePasswordModal} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <p className="text-sm text-gray-600">
                Set a new password for <strong>{passwordModal.user.email}</strong>
              </p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter new password"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Confirm new password"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-3 p-4 border-t bg-gray-50">
              <button
                onClick={closePasswordModal}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleChangePassword}
                disabled={changingPassword || !newPassword || !confirmPassword}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {changingPassword && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Change Password
              </button>
            </div>
          </div>
        </div>
      )}

      {addressModal.open && addressModal.user && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold">
                Addresses for {addressModal.user.customer_name || addressModal.user.email}
              </h3>
              <button onClick={closeAddressModal} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loadingAddresses ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              ) : editingAddress ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Address Label *</label>
                      <input
                        type="text"
                        value={editingAddress.address_name}
                        onChange={(e) => setEditingAddress({ ...editingAddress, address_name: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="e.g., Main Office"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Contact Name *</label>
                      <input
                        type="text"
                        value={editingAddress.name}
                        onChange={(e) => setEditingAddress({ ...editingAddress, name: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Contact name"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                    <input
                      type="text"
                      value={editingAddress.company || ''}
                      onChange={(e) => setEditingAddress({ ...editingAddress, company: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Company name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Address Line 1 *</label>
                    <input
                      type="text"
                      value={editingAddress.address_line_1}
                      onChange={(e) => setEditingAddress({ ...editingAddress, address_line_1: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Street address"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Address Line 2</label>
                    <input
                      type="text"
                      value={editingAddress.address_line_2 || ''}
                      onChange={(e) => setEditingAddress({ ...editingAddress, address_line_2: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Apt, suite, etc."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">City *</label>
                      <input
                        type="text"
                        value={editingAddress.city}
                        onChange={(e) => setEditingAddress({ ...editingAddress, city: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="City"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Postal Code *</label>
                      <input
                        type="text"
                        value={editingAddress.postal_code}
                        onChange={(e) => setEditingAddress({ ...editingAddress, postal_code: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Postal code"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                    <input
                      type="text"
                      value={editingAddress.country}
                      onChange={(e) => setEditingAddress({ ...editingAddress, country: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Country"
                    />
                  </div>
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="is_default"
                      checked={editingAddress.is_default}
                      onChange={(e) => setEditingAddress({ ...editingAddress, is_default: e.target.checked })}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <label htmlFor="is_default" className="ml-2 text-sm text-gray-700">
                      Set as default address
                    </label>
                  </div>
                  <div className="flex justify-end space-x-3 pt-4">
                    <button
                      onClick={cancelEditAddress}
                      className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={saveAddress}
                      disabled={savingAddress}
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center"
                    >
                      {savingAddress && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      <Save className="h-4 w-4 mr-2" />
                      Save Address
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {addresses.length === 0 ? (
                    <div className="text-center py-8">
                      <MapPin className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                      <p className="text-gray-600">No saved addresses</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {addresses.map((address) => (
                        <div key={address.id} className="border rounded-lg p-4 hover:border-blue-300 transition-colors">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2">
                                <span className="font-medium">{address.address_name}</span>
                                {address.is_default && (
                                  <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-800 rounded-full">Default</span>
                                )}
                              </div>
                              <p className="text-sm text-gray-600 mt-1">{address.name}</p>
                              {address.company && <p className="text-sm text-gray-500">{address.company}</p>}
                              <p className="text-sm text-gray-500">{address.address_line_1}</p>
                              {address.address_line_2 && <p className="text-sm text-gray-500">{address.address_line_2}</p>}
                              <p className="text-sm text-gray-500">{address.city}, {address.postal_code}</p>
                              <p className="text-sm text-gray-500">{address.country}</p>
                            </div>
                            <div className="flex space-x-2">
                              <button
                                onClick={() => startEditAddress(address)}
                                className="p-1.5 text-gray-400 hover:text-blue-600"
                                title="Edit"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => deleteAddress(address.id)}
                                className="p-1.5 text-gray-400 hover:text-red-600"
                                title="Delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {!editingAddress && (
              <div className="p-4 border-t bg-gray-50">
                <button
                  onClick={startNewAddress}
                  className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 flex items-center justify-center"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add New Address
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <Footer />
    </>
  );
};

export default UserManagement;
