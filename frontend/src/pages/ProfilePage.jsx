import { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader';
import { useAuth } from '../hooks/useAuth';
import {
  changeUserPassword,
  fetchUserProfile,
  updateUserProfile,
} from '../services/api';
import {
  validateChangePasswordForm,
  validateProfileForm,
} from '../utils/validation';

function PasswordField({
  id,
  name,
  label,
  value,
  placeholder,
  autoComplete,
  error,
  disabled,
  onChange,
}) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      <div className="password-input-wrap">
        <input
          id={id}
          name={name}
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={disabled}
        />
        <button
          type="button"
          className="btn-toggle-visibility"
          onClick={() => setIsVisible((prev) => !prev)}
          aria-label={isVisible ? `Hide ${label}` : `Show ${label}`}
          disabled={disabled}
        >
          {isVisible ? 'Hide' : 'Show'}
        </button>
      </div>
      {error && (
        <span id={`${id}-error`} className="field-error">
          {error}
        </span>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const { user, token, updateUser } = useAuth();

  const [profile, setProfile] = useState(user);
  const [isLoadingProfile, setIsLoadingProfile] = useState(() => Boolean(token));
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
  });
  const [profileFieldErrors, setProfileFieldErrors] = useState({});
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({});
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;

    async function loadProfile() {
      try {
        const data = await fetchUserProfile(token);
        if (!isCancelled && data?.user) {
          setProfile(data.user);
          setProfileForm({
            name: data.user.name || '',
            email: data.user.email || '',
          });
          updateUser(data.user);
        }
      } catch (error) {
        if (!isCancelled) {
          setProfileError(error.message || 'Failed to load profile details.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingProfile(false);
        }
      }
    }

    loadProfile();

    return () => {
      isCancelled = true;
    };
  }, [token, updateUser]);

  function handleProfileChange(event) {
    const { name, value } = event.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
    if (profileFieldErrors[name]) {
      setProfileFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (profileError) setProfileError('');
    if (profileSuccess) setProfileSuccess('');
  }

  function handleStartEdit() {
    setProfileForm({
      name: profile?.name || '',
      email: profile?.email || '',
    });
    setProfileFieldErrors({});
    setProfileError('');
    setProfileSuccess('');
    setIsEditingProfile(true);
  }

  function handleCancelEdit() {
    setProfileForm({
      name: profile?.name || '',
      email: profile?.email || '',
    });
    setProfileFieldErrors({});
    setProfileError('');
    setIsEditingProfile(false);
  }

  async function handleSaveProfile(event) {
    event.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    const errors = validateProfileForm(profileForm);
    if (Object.keys(errors).length > 0) {
      setProfileFieldErrors(errors);
      return;
    }

    setIsSavingProfile(true);
    try {
      const data = await updateUserProfile(token, {
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
      });
      setProfile(data.user);
      updateUser(data.user);
      setIsEditingProfile(false);
      setProfileSuccess(data.message || 'Profile updated successfully.');
    } catch (error) {
      setProfileError(error.message || 'Unable to update profile.');
    } finally {
      setIsSavingProfile(false);
    }
  }

  function handlePasswordChange(event) {
    const { name, value } = event.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    if (passwordFieldErrors[name]) {
      setPasswordFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (passwordError) setPasswordError('');
    if (passwordSuccess) setPasswordSuccess('');
  }

  async function handleChangePasswordSubmit(event) {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    const errors = validateChangePasswordForm(passwordForm);
    if (Object.keys(errors).length > 0) {
      setPasswordFieldErrors(errors);
      return;
    }

    setIsChangingPassword(true);
    try {
      const data = await changeUserPassword(token, {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
        confirmNewPassword: passwordForm.confirmNewPassword,
      });
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      });
      setPasswordFieldErrors({});
      setPasswordSuccess(data.message || 'Password updated successfully.');
    } catch (error) {
      setPasswordError(error.message || 'Unable to change password.');
    } finally {
      setIsChangingPassword(false);
    }
  }

  const createdDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'N/A';

  return (
    <div className="dashboard-shell">
      <AppHeader />

      <main className="dashboard-main">
        <section className="dashboard-intro">
          <div>
            <h1>Account Profile</h1>
            <p className="dashboard-lead">
              View and update your personal details and account password.
            </p>
          </div>
        </section>

        <div className="profile-grid">
          <section className="dashboard-card">
            <div className="profile-card-header">
              <h2 className="section-heading">Account Information</h2>
              {!isEditingProfile && !isLoadingProfile && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleStartEdit}
                >
                  Edit Profile
                </button>
              )}
            </div>

            {profileError && (
              <div className="alert-error" role="alert">
                {profileError}
              </div>
            )}

            {profileSuccess && (
              <div className="alert-success profile-alert" role="status">
                {profileSuccess}
              </div>
            )}

            {isLoadingProfile ? (
              <div className="profile-loading" role="status">
                <div className="spinner" aria-hidden="true" />
                <p>Loading profile...</p>
              </div>
            ) : isEditingProfile ? (
              <form className="auth-form" onSubmit={handleSaveProfile} noValidate>
                <div className="form-group">
                  <label htmlFor="profile-name">Full name</label>
                  <input
                    id="profile-name"
                    name="name"
                    type="text"
                    value={profileForm.name}
                    onChange={handleProfileChange}
                    aria-invalid={Boolean(profileFieldErrors.name)}
                    aria-describedby={
                      profileFieldErrors.name ? 'profile-name-error' : undefined
                    }
                    disabled={isSavingProfile}
                  />
                  {profileFieldErrors.name && (
                    <span id="profile-name-error" className="field-error">
                      {profileFieldErrors.name}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="profile-email">Email address</label>
                  <input
                    id="profile-email"
                    name="email"
                    type="email"
                    value={profileForm.email}
                    onChange={handleProfileChange}
                    aria-invalid={Boolean(profileFieldErrors.email)}
                    aria-describedby={
                      profileFieldErrors.email
                        ? 'profile-email-error'
                        : undefined
                    }
                    disabled={isSavingProfile}
                  />
                  {profileFieldErrors.email && (
                    <span id="profile-email-error" className="field-error">
                      {profileFieldErrors.email}
                    </span>
                  )}
                </div>

                <div className="task-form-actions">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={isSavingProfile}
                  >
                    {isSavingProfile ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleCancelEdit}
                    disabled={isSavingProfile}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <dl className="profile-details-list">
                <div className="detail-item">
                  <dt>Full Name</dt>
                  <dd>{profile?.name || 'N/A'}</dd>
                </div>
                <div className="detail-item">
                  <dt>Email Address</dt>
                  <dd>{profile?.email || 'N/A'}</dd>
                </div>
                <div className="detail-item">
                  <dt>Account Created</dt>
                  <dd>{createdDate}</dd>
                </div>
              </dl>
            )}
          </section>

          <section className="dashboard-card">
            <h2 className="section-heading">Change Password</h2>

            {passwordError && (
              <div className="alert-error" role="alert">
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="alert-success profile-alert" role="status">
                {passwordSuccess}
              </div>
            )}

            <form
              className="auth-form"
              onSubmit={handleChangePasswordSubmit}
              noValidate
            >
              <PasswordField
                id="current-password"
                name="currentPassword"
                label="Current password"
                autoComplete="current-password"
                placeholder="Enter your current password"
                value={passwordForm.currentPassword}
                onChange={handlePasswordChange}
                error={passwordFieldErrors.currentPassword}
                disabled={isChangingPassword}
              />

              <PasswordField
                id="new-password"
                name="newPassword"
                label="New password"
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                error={passwordFieldErrors.newPassword}
                disabled={isChangingPassword}
              />

              <PasswordField
                id="confirm-new-password"
                name="confirmNewPassword"
                label="Confirm new password"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={passwordForm.confirmNewPassword}
                onChange={handlePasswordChange}
                error={passwordFieldErrors.confirmNewPassword}
                disabled={isChangingPassword}
              />

              <button
                type="submit"
                className="btn-primary"
                disabled={isChangingPassword}
              >
                {isChangingPassword ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
