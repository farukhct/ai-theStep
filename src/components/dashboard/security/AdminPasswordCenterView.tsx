import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  KeyRound,
  Lock,
  RotateCcw,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Copy,
  Check,
  Users,
  Link2
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { apiRequest, ApiError, clearInMemorySessionTokens } from '../../../services/apiClient';
import { PasswordStrengthMeter } from '../../auth/PasswordStrengthMeter';

interface DirectoryUserRow {
  uid: string;
  username: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
  hasPassword: boolean;
}

export const AdminPasswordCenterView: React.FC = () => {
  const { currentUser, hasPermission, refreshSessionUser } = useAuth();
  const { addToast } = useNotification();
  const navigate = useNavigate();

  const canManageUsers = hasPermission('users.update');
  const minAdminPwLen = 12;

  // Card 1: Change / Set Own Admin Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showOwnPw, setShowOwnPw] = useState(false);
  const [savingOwnPw, setSavingOwnPw] = useState(false);
  const [ownPwError, setOwnPwError] = useState('');

  // Card 2: Reset Own Admin Password via Token
  const [issuingSelfReset, setIssuingSelfReset] = useState(false);
  const [selfResetMessage, setSelfResetMessage] = useState('');
  const [selfResetToken, setSelfResetToken] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);
  const [applyingReset, setApplyingReset] = useState(false);
  const [resetError, setResetError] = useState('');
  const [copiedSelfLink, setCopiedSelfLink] = useState(false);

  // Card 3: Administer Team / Staff / Other Admin Passwords
  const [users, setUsers] = useState<DirectoryUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [targetActionMode, setTargetActionMode] = useState<'link' | 'direct'>('link');
  const [directNewPassword, setDirectNewPassword] = useState('');
  const [directConfirmPassword, setDirectConfirmPassword] = useState('');
  const [showDirectPw, setShowDirectPw] = useState(false);
  const [busyTargetAction, setBusyTargetAction] = useState(false);
  const [issuedTargetLink, setIssuedTargetLink] = useState<{ email: string; path: string } | null>(null);
  const [copiedTargetLink, setCopiedTargetLink] = useState(false);

  const loadDirectoryUsers = useCallback(async () => {
    if (!canManageUsers) return;
    setLoadingUsers(true);
    try {
      const res = await apiRequest<{ users: DirectoryUserRow[] }>('/api/admin/users?pageSize=60');
      const filtered = (res.users || []).filter((u) => u.uid !== currentUser?.uid);
      setUsers(filtered);
      if (filtered.length > 0 && !selectedUserId) {
        setSelectedUserId(filtered[0].uid);
      }
    } catch {
      // Ignore transient permission errors
    } finally {
      setLoadingUsers(false);
    }
  }, [canManageUsers, currentUser?.uid, selectedUserId]);

  useEffect(() => {
    loadDirectoryUsers();
  }, [loadDirectoryUsers]);

  const handleUpdateOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwError('');
    if (newPassword !== confirmNewPassword) {
      setOwnPwError('New passwords do not match.');
      return;
    }
    if (newPassword.length < minAdminPwLen) {
      setOwnPwError(`Administrator password must be at least ${minAdminPwLen} characters long.`);
      return;
    }

    setSavingOwnPw(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword }
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      await refreshSessionUser();
      addToast(
        'Admin Password Updated',
        'Your administrator password was saved and other active sessions were signed out.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to update administrator password.';
      setOwnPwError(msg);
      addToast('Password Update Failed', msg, 'error');
    } finally {
      setSavingOwnPw(false);
    }
  };

  const handleRequestSelfReset = async () => {
    if (!currentUser?.email) return;
    setResetError('');
    setIssuingSelfReset(true);
    try {
      const res = await apiRequest<{ message: string; resetTokenPreview?: string }>(
        '/api/admin/auth/forgot-password',
        {
          method: 'POST',
          body: { identifier: currentUser.email }
        }
      );
      setSelfResetMessage(res.message);
      if (res.resetTokenPreview) {
        setSelfResetToken(res.resetTokenPreview);
        setTokenInput(res.resetTokenPreview);
      }
      addToast('Reset Token Issued', 'Single-use admin password reset token created.', 'success');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to issue reset token.';
      setResetError(msg);
    } finally {
      setIssuingSelfReset(false);
    }
  };

  const handleApplySelfReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    if (!tokenInput.trim()) {
      setResetError('Reset token or link is required.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('Passwords do not match.');
      return;
    }
    if (resetNewPassword.length < minAdminPwLen) {
      setResetError(`Administrator password must be at least ${minAdminPwLen} characters long.`);
      return;
    }

    setApplyingReset(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: { token: tokenInput.trim(), newPassword: resetNewPassword }
      });
      clearInMemorySessionTokens();
      await refreshSessionUser().catch(() => null);
      addToast(
        'Admin Password Reset',
        'Password reset completed and active sessions revoked. Sign in with your new password.',
        'success'
      );
      navigate('/admin/login', { replace: true });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to apply password reset token.';
      setResetError(msg);
      addToast('Reset Failed', msg, 'error');
    } finally {
      setApplyingReset(false);
    }
  };

  const handleTeamPasswordAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;

    const targetUser = users.find((u) => u.uid === selectedUserId);
    if (!targetUser) return;

    setIssuedTargetLink(null);

    if (targetActionMode === 'direct') {
      if (directNewPassword !== directConfirmPassword) {
        addToast('Mismatch', 'Passwords do not match.', 'error');
        return;
      }
      setBusyTargetAction(true);
      try {
        const res = await apiRequest<{ message: string; revokedSessions: number }>(
          `/api/admin/users/${selectedUserId}/set-password`,
          {
            method: 'POST',
            body: { newPassword: directNewPassword }
          }
        );
        setDirectNewPassword('');
        setDirectConfirmPassword('');
        await loadDirectoryUsers();
        addToast('Password Applied', res.message, 'success');
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Could not set user password.';
        addToast('Update Failed', msg, 'error');
      } finally {
        setBusyTargetAction(false);
      }
    } else {
      setBusyTargetAction(true);
      try {
        const res = await apiRequest<{ resetLink?: string; message: string }>(
          `/api/admin/users/${selectedUserId}/reset-password`,
          { method: 'POST' }
        );
        if (res.resetLink) {
          setIssuedTargetLink({ email: targetUser.email, path: res.resetLink });
        }
        addToast('Reset Link Issued', res.message, 'success');
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Could not initiate password reset.';
        addToast('Reset Failed', msg, 'error');
      } finally {
        setBusyTargetAction(false);
      }
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const selectedTarget = users.find((u) => u.uid === selectedUserId);
  const selfResetPath = selfResetToken
    ? `/reset-password?token=${encodeURIComponent(selfResetToken)}&portal=admin`
    : '';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 dark:border-gray-800 dark:bg-white/[0.03] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#ECF3FF] dark:bg-[#465FFF]/15 text-[#465FFF] dark:text-[#7592FF] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Admin Password &amp; Reset Center
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Set or rotate your administrator password, trigger a single-use token reset, or reset team credentials with automatic session revocation.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
            currentUser?.hasPassword
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30'
              : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>
            {currentUser?.hasPassword ? 'Admin Password Active' : 'No Local Password Set Yet'}
          </span>
        </span>
      </div>

      {/* Top Grid: Own Admin Password + Self Reset Workflow */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Set / Update Current Admin Password */}
        <form
          onSubmit={handleUpdateOwnPassword}
          className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03] space-y-4"
        >
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100 dark:border-gray-800">
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#465FFF]" />
                <span>
                  {currentUser?.hasPassword ? 'Change Admin Password' : 'Set Admin Password'}
                </span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Signed in as <span className="font-semibold text-gray-800 dark:text-gray-200">{currentUser?.email}</span>. Minimum {minAdminPwLen} characters.
              </p>
            </div>
          </div>

          {ownPwError && (
            <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{ownPwError}</span>
            </div>
          )}

          {currentUser?.hasPassword && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                Current Admin Password *
              </label>
              <div className="relative">
                <input
                  type={showOwnPw ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full px-3 py-2 pr-9 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowOwnPw(!showOwnPw)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
                  aria-label={showOwnPw ? 'Hide passwords' : 'Show passwords'}
                >
                  {showOwnPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                New Admin Password *
              </label>
              {!currentUser?.hasPassword && (
                <button
                  type="button"
                  onClick={() => setShowOwnPw(!showOwnPw)}
                  className="text-[11px] font-semibold text-[#465FFF] hover:underline cursor-pointer"
                >
                  {showOwnPw ? 'Hide' : 'Show'}
                </button>
              )}
            </div>
            <input
              type={showOwnPw ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={minAdminPwLen}
              placeholder={`Minimum ${minAdminPwLen} chars (upper, lower, number, symbol)`}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
              required
            />
            <PasswordStrengthMeter password={newPassword} minLength={minAdminPwLen} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
              Confirm New Password *
            </label>
            <input
              type={showOwnPw ? 'text' : 'password'}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              minLength={minAdminPwLen}
              placeholder="Repeat new administrator password"
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
              required
            />
          </div>

          <button
            type="submit"
            disabled={savingOwnPw}
            className="w-full py-2.5 rounded-lg bg-[#465FFF] hover:bg-[#3641F5] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {savingOwnPw
              ? 'Saving Administrator Password...'
              : currentUser?.hasPassword
              ? 'Update Admin Password'
              : 'Save Admin Password'}
          </button>
        </form>

        {/* Card 2: Reset Admin Password (Single-Use Token Flow) */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03] space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100 dark:border-gray-800">
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#ff4300]" />
                <span>Reset Admin Password</span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Generate a single-use encrypted recovery token for <span className="font-semibold">{currentUser?.email}</span> and sign out all active devices upon reset.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={issuingSelfReset}
              onClick={handleRequestSelfReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#292933] hover:bg-[#1b1b28] dark:bg-gray-800 dark:hover:bg-gray-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5 text-[#ff4300]" />
              <span>{issuingSelfReset ? 'Issuing Token...' : 'Issue Admin Reset Token'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/admin/forgot-password')}
              className="px-3.5 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
            >
              Open Recovery Portal
            </button>
          </div>

          {selfResetMessage && (
            <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10 text-xs text-emerald-800 dark:text-emerald-200 space-y-2">
              <p className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{selfResetMessage}</span>
              </p>
              {selfResetToken && (
                <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-gray-900 border border-emerald-200 dark:border-emerald-700/50 rounded-lg p-2">
                  <code className="font-mono text-[11px] break-all flex-1 text-gray-800 dark:text-gray-200">
                    {selfResetToken}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}${selfResetPath}`);
                      setCopiedSelfLink(true);
                      setTimeout(() => setCopiedSelfLink(false), 1500);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-gray-100 dark:bg-gray-800 text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedSelfLink ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSelfLink ? 'Copied Link' : 'Copy Link'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {resetError && (
            <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resetError}</span>
            </div>
          )}

          <form onSubmit={handleApplySelfReset} className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Reset Token or Link *
              </label>
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste reset token issued above"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 font-mono text-xs text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    New Password *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowResetPw(!showResetPw)}
                    className="text-[11px] font-semibold text-[#465FFF] hover:underline cursor-pointer"
                  >
                    {showResetPw ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  type={showResetPw ? 'text' : 'password'}
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  minLength={minAdminPwLen}
                  placeholder={`Min ${minAdminPwLen} chars`}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Confirm Password *
                </label>
                <input
                  type={showResetPw ? 'text' : 'password'}
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  minLength={minAdminPwLen}
                  placeholder="Confirm password"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
                  required
                />
              </div>
            </div>

            {resetNewPassword && (
              <PasswordStrengthMeter password={resetNewPassword} minLength={minAdminPwLen} />
            )}

            <button
              type="submit"
              disabled={applyingReset}
              className="w-full py-2.5 rounded-lg bg-[#ff4300] hover:bg-[#d93800] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {applyingReset ? 'Applying Reset & Revoking Sessions...' : 'Reset Password & Sign In Again'}
            </button>
          </form>
        </div>
      </div>

      {/* Card 3: Team / Other Admin & Staff Password Reset (RBAC users.update) */}
      {canManageUsers && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-gray-800">
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#465FFF]" />
                <span>Reset or Assign Team Account Passwords</span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Issue a single-use reset link or directly assign a new password for subordinate administrators, staff, or customer accounts.
              </p>
            </div>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Filter user by name, email, role..."
              className="w-full sm:w-64 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
            />
          </div>

          <form onSubmit={handleTeamPasswordAction} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-2">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                Select Account ({filteredUsers.length})
              </label>
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  setIssuedTargetLink(null);
                }}
                disabled={loadingUsers || filteredUsers.length === 0}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
              >
                {filteredUsers.length === 0 ? (
                  <option value="">No other accounts found</option>
                ) : (
                  filteredUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.fullName} ({u.email}) — {u.role} [{u.status}]
                    </option>
                  ))
                )}
              </select>

              {selectedTarget && (
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-800 text-[11px] space-y-1">
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {selectedTarget.fullName} (@{selectedTarget.username})
                  </p>
                  <p className="text-gray-500 dark:text-gray-400">
                    Role: <span className="uppercase font-semibold">{selectedTarget.role}</span> · Password:{' '}
                    {selectedTarget.hasPassword ? 'Configured' : 'Not set'}
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetActionMode('link')}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    targetActionMode === 'link'
                      ? 'border-[#465FFF] bg-[#ECF3FF]/70 dark:bg-[#465FFF]/15'
                      : 'border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <p className="text-xs font-semibold text-gray-900 dark:text-white">
                    Issue Reset Link
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                    Creates a single-use reset token &amp; signs out active sessions
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetActionMode('direct')}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    targetActionMode === 'direct'
                      ? 'border-[#465FFF] bg-[#ECF3FF]/70 dark:bg-[#465FFF]/15'
                      : 'border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <p className="text-xs font-semibold text-gray-900 dark:text-white">
                    Set Password Directly
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                    Assign a new password immediately &amp; unlock account
                  </p>
                </button>
              </div>

              {targetActionMode === 'direct' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                          New Password *
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowDirectPw(!showDirectPw)}
                          className="text-[11px] font-semibold text-[#465FFF] hover:underline cursor-pointer"
                        >
                          {showDirectPw ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      <input
                        type={showDirectPw ? 'text' : 'password'}
                        value={directNewPassword}
                        onChange={(e) => setDirectNewPassword(e.target.value)}
                        minLength={selectedTarget?.role === 'customer' ? 8 : 12}
                        placeholder="Enter strong password"
                        className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Confirm Password *
                      </label>
                      <input
                        type={showDirectPw ? 'text' : 'password'}
                        value={directConfirmPassword}
                        onChange={(e) => setDirectConfirmPassword(e.target.value)}
                        minLength={selectedTarget?.role === 'customer' ? 8 : 12}
                        placeholder="Confirm password"
                        className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:border-[#465FFF] focus:outline-none"
                        required
                      />
                    </div>
                  </div>
                  <PasswordStrengthMeter
                    password={directNewPassword}
                    minLength={selectedTarget?.role === 'customer' ? 8 : 12}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busyTargetAction || !selectedUserId}
                className="px-5 py-2.5 rounded-lg bg-[#465FFF] hover:bg-[#3641F5] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {busyTargetAction
                  ? 'Processing...'
                  : targetActionMode === 'link'
                  ? 'Generate Single-Use Reset Link'
                  : 'Apply New Password & Revoke Sessions'}
              </button>

              {issuedTargetLink && (
                <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10 text-xs space-y-2">
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Reset link generated for {issuedTargetLink.email}:
                  </p>
                  <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-gray-900 border border-emerald-200 dark:border-emerald-700/50 rounded-lg p-2">
                    <code className="font-mono text-[11px] break-all flex-1 text-gray-800 dark:text-gray-200">
                      {`${window.location.origin}${issuedTargetLink.path}`}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}${issuedTargetLink.path}`);
                        setCopiedTargetLink(true);
                        setTimeout(() => setCopiedTargetLink(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-gray-100 dark:bg-gray-800 text-[11px] font-semibold cursor-pointer"
                    >
                      {copiedTargetLink ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedTargetLink ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
