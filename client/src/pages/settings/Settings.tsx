import { useState, useEffect } from 'react';
import {
  User,
  Lock,
  Bell,
  Palette,
  Save,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Monitor,
  CheckCircle2,
  Camera,
  Clock,
  Upload,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Button, Card, Input, Select } from '../../components/ui';
import { Separator } from '../../components/ui/separator';
import { useAuthStore } from '../../store/authStore';
import { useApiClient } from '../../hooks/useApiClient';
import { cn } from '@/lib/utils';
import LocationPicker from '../../components/LocationPicker';
import { API_ROUTES } from '../../constants/routes';

/* ── Schemas ─────────────────────────────────────────────── */
const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(6, 'Minimum 6 characters'),
    newPassword: z.string().min(6, 'Minimum 6 characters'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

/* ── Notification prefs stored in localStorage ───────────── */
const NOTIF_KEY = 'hrm_notif_prefs';
const defaultNotifPrefs = {
  email: true,
  leave: true,
  attendance: true,
  payroll: true,
};

/* ── Appearance prefs stored in localStorage ─────────────── */
const APPEARANCE_KEY = 'hrm_appearance';
const defaultAppearance = { theme: 'light', language: 'en', dateFormat: 'DD/MM/YYYY' };

function applyTheme(theme: string) {
  const html = document.documentElement;
  if (theme === 'dark') {
    html.classList.add('dark');
  } else if (theme === 'light') {
    html.classList.remove('dark');
  } else {
    // system
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    html.classList.toggle('dark', prefersDark);
  }
}

/* ═══════════════════════════════════════════════════════════ */
const Settings = () => {
  const api = useApiClient();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('profile');
  const [isLoading, setIsLoading] = useState(false);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isCompanyAdmin = user?.role === 'ADMIN';
  const canManageCompany = isCompanyAdmin || user?.role === 'BRANCH_ADMIN' || user?.role === 'JUNIOR_ADMIN' || user?.role === 'HR' || isSuperAdmin;
  const isViewOnly = user?.role === 'ADMIN' || user?.role === 'JUNIOR_ADMIN' || user?.role === 'BRANCH_ADMIN' || user?.role === 'HR';

  /* Resolve phone: user.phone first, then fallback to company/branch phone */
  const resolvedPhone = (() => {
    if (user?.phone) return user.phone;
    if (user?.role === 'ADMIN' && typeof user.company === 'object' && user.company?.phone)
      return user.company.phone;
    if ((user?.role === 'JUNIOR_ADMIN' || user?.role === 'BRANCH_ADMIN') && typeof user.branch === 'object' && user.branch?.phone)
      return user.branch.phone;
    return '';
  })();

  /* password visibility */
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  /* company logo & letter footer */
  const [companyLogo, setCompanyLogo] = useState('');
  const [letterSignature, setLetterSignature] = useState('');
  const [letterFooter, setLetterFooter] = useState('');
  const [isLogoSaving, setIsLogoSaving] = useState(false);

  /* company location */
  const [companyAddress, setCompanyAddress] = useState('');
  const [companyLocation, setCompanyLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [companyRadius, setCompanyRadius] = useState(10);
  const [isCompanyLoading, setIsCompanyLoading] = useState(false);
  const [isCompanySaving, setIsCompanySaving] = useState(false);

  /* company overtime settings */
  const [isOvertimeEnabled, setIsOvertimeEnabled] = useState(false);
  const [otMinMinutes, setOtMinMinutes] = useState(60);
  const [otApprovalRequired, setOtApprovalRequired] = useState(true);
  const [otMultiplier, setOtMultiplier] = useState(1.5);

  /* notification prefs */
  const [notifPrefs, setNotifPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(NOTIF_KEY) || 'null') ?? defaultNotifPrefs;
    } catch {
      return defaultNotifPrefs;
    }
  });

  /* appearance */
  const [appearance, setAppearance] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(APPEARANCE_KEY) || 'null') ?? defaultAppearance;
    } catch {
      return defaultAppearance;
    }
  });

  /* apply saved theme on mount */
  useEffect(() => {
    applyTheme(appearance.theme);
  }, []);

  /* ── Profile form ─────────────── */
  const {
    register: regProfile,
    handleSubmit: submitProfile,
    formState: { errors: profileErrors },
    reset: resetProfile,
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name || '', email: user?.email || '', phone: resolvedPhone },
  });

  /* Sync profile form whenever user data changes (fixes phone not showing) */
  useEffect(() => {
    if (user) {
      resetProfile({
        name: user.name || '',
        email: user.email || '',
        phone: resolvedPhone,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!canManageCompany) return;

    const fetchCompany = async () => {
      setIsCompanyLoading(true);
      try {
        const response = await api.get(API_ROUTES.TENANTS.SELF);
        const company = response.data?.data;

        setCompanyLogo(company?.logo || company?.logoUrl || '');
        setLetterSignature(company?.letterSignature || '');
        setLetterFooter(company?.letterFooter || '');
        setCompanyAddress(company?.address || '');
        setCompanyRadius(company?.radius || 10);
        setIsOvertimeEnabled(company?.isOvertimeEnabled ?? false);
        setOtMinMinutes(company?.otMinMinutes ?? 60);
        setOtApprovalRequired(company?.otApprovalRequired ?? true);
        setOtMultiplier(company?.otMultiplier ?? 1.5);

        if (company?.latitude && company?.longitude) {
          setCompanyLocation({ lat: company.latitude, lng: company.longitude });
        } else {
          setCompanyLocation(null);
        }
      } catch (error: unknown) {
        const err = error as { response?: { data?: { message?: string } } };
        toast.error(err.response?.data?.message || 'Failed to load company info');
      } finally {
        setIsCompanyLoading(false);
      }
    };

    fetchCompany();
  }, [canManageCompany]);


  /* ── Password form ────────────── */
  const {
    register: regPassword,
    handleSubmit: submitPassword,
    formState: { errors: passwordErrors },
    reset: resetPassword,
  } = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });

  /* ══ Handlers ══════════════════════════════════════════════ */

  const onProfileSubmit = async (data: ProfileForm) => {
    setIsLoading(true);
    try {
      // PUT /auth/me or /users/me — update currently-logged-in user's profile
      if (!user?._id) {
        throw new Error('Unable to update profile');
      }
      await api.put(API_ROUTES.USERS.BY_ID(user._id), { name: data.name, phone: data.phone });
      toast.success('Profile updated successfully ✓');
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Profile update failed');
    } finally {
      setIsLoading(false);
    }
  };

  const onPasswordSubmit = async (data: PasswordForm) => {
    setIsLoading(true);
    try {
      if (!user?._id) {
        throw new Error('Unable to update password');
      }
      await api.put(API_ROUTES.USERS.RESET_PASSWORD(user._id), {
        password: data.newPassword,
        confirmPassword: data.confirmPassword,
      });
      toast.success('Password changed successfully ✓');
      resetPassword();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setIsLoading(false);
    }
  };

  const onCompanyLocationSave = async () => {
    if (!isCompanyAdmin) return;
    setIsCompanySaving(true);
    try {
      const payload = {
        address: companyAddress || undefined,
        latitude: companyLocation?.lat,
        longitude: companyLocation?.lng,
        radius: companyRadius || undefined,
      };
      await api.put(API_ROUTES.TENANTS.SELF, payload);
      toast.success('Company location updated successfully ✓');
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to update company location');
    } finally {
      setIsCompanySaving(false);
    }
  };

  const [isOvertimeSaving, setIsOvertimeSaving] = useState(false);

  const onOvertimeSave = async () => {
    if (!isCompanyAdmin && !isSuperAdmin) return;
    setIsOvertimeSaving(true);
    try {
      const payload = {
        isOvertimeEnabled,
        otMinMinutes,
        otApprovalRequired,
        otMultiplier,
      };
      await api.put(API_ROUTES.TENANTS.SELF, payload);
      toast.success('Overtime settings updated successfully ✓');
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to update overtime settings');
    } finally {
      setIsOvertimeSaving(false);
    }
  };

  const saveNotifPrefs = () => {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(notifPrefs));
    toast.success('Notification preferences saved ✓');
  };

  // const saveAppearance = () => {
  //   localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
  //   applyTheme(appearance.theme);
  //   toast.success('Appearance settings saved ✓');
  // };

  const handleThemeChange = (theme: string) => {
    const updated = { ...appearance, theme };
    setAppearance(updated);
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(updated));
    applyTheme(theme);
  };

  const handleLanguageChange = (lang: string) => {
    const updated = { ...appearance, language: lang };
    setAppearance(updated);
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(updated));
    toast.success('Language updated successfully ✓');
  };

  const handleDateFormatChange = (format: string) => {
    const updated = { ...appearance, dateFormat: format };
    setAppearance(updated);
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(updated));
    toast.success('Date format updated successfully ✓');
  };

  /* ══ Tabs config ══════════════════════════════════════════ */
  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    // Security tab hidden for all roles except SUPER_ADMIN for now.
    isSuperAdmin && { id: 'security', label: 'Security', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    (isSuperAdmin || isCompanyAdmin) && { id: 'overtime', label: 'Overtime Settings', icon: Clock },
  ].filter(Boolean) as Array<{ id: string; label: string; icon: typeof User }>;

  const notifItems = [
    { key: 'email' as const, label: 'Email Notifications', desc: 'Receive notifications via email' },
    { key: 'leave' as const, label: 'Leave Updates', desc: 'Approvals and rejection alerts' },
    { key: 'attendance' as const, label: 'Attendance Reminders', desc: 'Daily check-in / check-out reminders' },
    { key: 'payroll' as const, label: 'Payroll Notifications', desc: 'Salary credit and payslip alerts' },
  ];

  const themeOptions = [
    { id: 'light', label: 'Light', icon: Sun, preview: 'bg-slate-100 border-slate-200' },
    { id: 'dark', label: 'Dark', icon: Moon, preview: 'bg-slate-900 border-slate-700' },
    { id: 'system', label: 'System', icon: Monitor, preview: 'bg-gradient-to-br from-slate-900 to-slate-100' },
  ];

  /* ── Shared eye-toggle button ─── */
  const EyeToggle = ({ show, onToggle }: { show: boolean; onToggle: () => void }) => (
    <button
      type="button"
      onClick={onToggle}
      className="w-7 h-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-teal-400 hover:bg-teal-500/10 transition-all hover:scale-110 active:scale-95"
    >
      <span className="relative w-4 h-4 block">
        <Eye className={cn('w-4 h-4 absolute inset-0 transition-all duration-200', show ? 'opacity-0 scale-50 rotate-90' : 'opacity-100 scale-100 rotate-0')} />
        <EyeOff className={cn('w-4 h-4 absolute inset-0 transition-all duration-200', show ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 -rotate-90')} />
      </span>
    </button>
  );

  /* ══════════════════════════════════════════════════════════ */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fadeIn">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1 text-sm">Manage your account preferences</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar tabs */}
        <Card padding="sm" className="lg:col-span-1 h-fit animate-fadeIn" style={{ animationDelay: '100ms' }}>
          <nav className="space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 text-left text-sm font-medium',
                  activeTab === tab.id
                    ? 'bg-teal-500 text-white shadow-sm shadow-teal-500/25'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <tab.icon className="w-4 h-4 shrink-0" />
                {tab.label}
              </button>
            ))}
          </nav>
        </Card>

        {/* Content panel */}
        <div className="lg:col-span-3">

          {/* ── Profile ──────────────────────────────────── */}
          {activeTab === 'profile' && (
            <>
              <Card className="animate-fadeIn" style={{ animationDelay: '150ms' }}>
                {/* header */}
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center shadow-md shadow-teal-500/20">
                    <User className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold">Profile Information</h2>
                    <p className="text-xs text-muted-foreground">
                      {isViewOnly ? 'Your profile details (view only)' : 'Update your personal details'}
                    </p>
                  </div>
                </div>

                <form onSubmit={submitProfile(onProfileSubmit)} className="space-y-5">
                  {/* Avatar */}
                  <div className="flex items-center gap-5">
                    <div className="relative group">
                      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                        {(user?.name || "U").charAt(0).toUpperCase()}
                      </div>
                      <button
                        type="button"
                        onClick={() => toast('Avatar upload coming soon', { icon: '🖼️' })}
                        className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                      >
                        <Camera className="w-6 h-6 text-white" />
                      </button>
                    </div>
                    <div>
                      <p className="text-sm font-medium">{user?.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{user?.roleLabel || user?.role?.replace('_', ' ')}</p>
                      <button
                        type="button"
                        onClick={() => toast('Avatar upload coming soon', { icon: '🖼️' })}
                        className="text-xs text-teal-500 hover:text-teal-400 mt-1 transition-colors"
                      >
                        Change avatar →
                      </button>
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      label="Full Name"
                      placeholder="Enter your name"
                      error={profileErrors.name?.message}
                      readOnly={isViewOnly}
                      className={isViewOnly ? 'opacity-70 cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}
                      {...regProfile('name')}
                    />
                    <Input
                      label="Email Address"
                      type="email"
                      placeholder="you@company.com"
                      error={profileErrors.email?.message}
                      readOnly={isViewOnly}
                      className={isViewOnly ? 'opacity-70 cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}
                      {...regProfile('email')}
                    />
                    <Input
                      label="Phone Number"
                      type="tel"
                      placeholder="+91 XXXXX XXXXX"
                      readOnly={isViewOnly}
                      className={isViewOnly ? 'opacity-70 cursor-not-allowed bg-slate-100 dark:bg-slate-800' : ''}
                      {...regProfile('phone')}
                    />
                  </div>

                  {/* <div className="flex justify-end pt-2">
                  <Button type="submit" isLoading={isLoading} leftIcon={<Save className="w-4 h-4" />}>
                    Save Changes
                  </Button>
                </div> */}
                </form>
              </Card>

              {canManageCompany && (
                <Card className="animate-fadeIn mt-6" style={{ animationDelay: '170ms' }}>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md shadow-blue-500/20">
                      <Upload className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold">Company Logo & Signature</h2>
                      <p className="text-xs text-muted-foreground">
                        Upload company logo and authorized signature for letters
                      </p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Logo Section */}
                      <div className="space-y-3">
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Company Logo</label>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                          {companyLogo ? (
                            <div className="w-28 h-20 border border-slate-200 dark:border-slate-700 rounded-lg p-2 flex items-center justify-center bg-slate-50 dark:bg-slate-800 shrink-0">
                              <img
                                src={companyLogo}
                                alt="Company Logo"
                                className="max-h-full max-w-full object-contain"
                                onError={() => {
                                  toast.error("Invalid or corrupted image file! Please choose a valid PNG or JPG image.");
                                  setCompanyLogo("");
                                }}
                              />
                            </div>
                          ) : (
                            <div className="w-28 h-20 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg flex items-center justify-center text-xs text-muted-foreground bg-slate-50 dark:bg-slate-800 shrink-0">
                              No Logo
                            </div>
                          )}
                          <div className="space-y-2">
                            <input
                              type="file"
                              accept="image/png, image/jpeg, image/webp"
                              id="company-logo-file-input"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                if (!file.type.startsWith("image/") || file.type.includes("pdf")) {
                                  toast.error("pls upload jpg or png");
                                  return;
                                }
                                if (file.size > 2 * 1024 * 1024) {
                                  toast.error("Logo image size 2MB se kam honi chahiye.");
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  const resultStr = (reader.result as string) || "";
                                  if (!resultStr.startsWith("data:image/")) {
                                    toast.error("Invalid image format! Kripya PNG, JPG ya WEBP image choose karein.");
                                    return;
                                  }
                                  setCompanyLogo(resultStr);
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => document.getElementById("company-logo-file-input")?.click()}
                              >
                                Choose Image
                              </Button>
                              {companyLogo && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-500 hover:text-red-600"
                                  onClick={() => setCompanyLogo("")}
                                >
                                  Remove Logo
                                </Button>
                              )}
                            </div>
                            <p className="text-xs text-slate-500">Formats: PNG, JPG (Max: 2MB)</p>
                          </div>
                        </div>
                      </div>

                      {/* Signature Section */}
                      <div className="space-y-3">
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Authorized Signature / Stamp</label>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                          {letterSignature ? (
                            <div className="w-28 h-20 border border-slate-200 dark:border-slate-700 rounded-lg p-2 flex items-center justify-center bg-slate-50 dark:bg-slate-800 shrink-0">
                              <img
                                src={letterSignature}
                                alt="Authorized Signature"
                                className="max-h-full max-w-full object-contain"
                                onError={() => {
                                  toast.error("Invalid or corrupted image file! Please choose a valid PNG or JPG image.");
                                  setLetterSignature("");
                                }}
                              />
                            </div>
                          ) : (
                            <div className="w-28 h-20 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg flex items-center justify-center text-xs text-muted-foreground bg-slate-50 dark:bg-slate-800 shrink-0">
                              No Signature
                            </div>
                          )}
                          <div className="space-y-2">
                            <input
                              type="file"
                              accept="image/png, image/jpeg, image/webp"
                              id="company-signature-file-input"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                if (!file.type.startsWith("image/") || file.type.includes("pdf")) {
                                  toast.error("pls upload jpg or png");
                                  return;
                                }
                                if (file.size > 2 * 1024 * 1024) {
                                  toast.error("Signature image size 2MB se kam honi chahiye.");
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  const resultStr = (reader.result as string) || "";
                                  if (!resultStr.startsWith("data:image/")) {
                                    toast.error("Invalid image format! Kripya PNG, JPG ya WEBP image choose karein.");
                                    return;
                                  }
                                  setLetterSignature(resultStr);
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => document.getElementById("company-signature-file-input")?.click()}
                              >
                                Choose Signature
                              </Button>
                              {letterSignature && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-500 hover:text-red-600"
                                  onClick={() => setLetterSignature("")}
                                >
                                  Remove Signature
                                </Button>
                              )}
                            </div>
                            <p className="text-xs text-slate-500">Formats: PNG, JPG (Max: 2MB)</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                      <label className="text-sm font-medium">Company Letterhead Address / Footer</label>
                      <Input
                        type="text"
                        placeholder="Enter your company's registered address here"
                        value={letterFooter}
                        onChange={(e) => setLetterFooter(e.target.value)}
                      />
                      <p className="text-xs text-slate-500">This address will appear above the divider line at the bottom of Offer & Joining Letters.</p>
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          setIsLogoSaving(true);
                          try {
                            await api.put(API_ROUTES.TENANTS.SELF, { logo: companyLogo, letterSignature, letterFooter });
                            toast.success("Settings saved successfully ✓");
                          } catch (error: unknown) {
                            const err = error as { response?: { data?: { message?: string } } };
                            toast.error(err.response?.data?.message || "Failed to save company settings");
                          } finally {
                            setIsLogoSaving(false);
                          }
                        }}
                        isLoading={isLogoSaving}
                      >
                        Save Settings
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {isCompanyAdmin && (
                <Card className="animate-fadeIn mt-6" style={{ animationDelay: '180ms' }}>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shadow-md shadow-emerald-500/20">
                      <User className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold">Company Location</h2>
                      <p className="text-xs text-muted-foreground">
                        Set your company address, map location, and radius
                      </p>
                    </div>
                  </div>

                  {isCompanyLoading ? (
                    <p className="text-sm text-muted-foreground">Loading company location...</p>
                  ) : (
                    <div className="space-y-4">
                      <LocationPicker
                        addressValue={companyAddress}
                        value={companyLocation}
                        onChange={(coords) => setCompanyLocation(coords)}
                        onAddressChange={setCompanyAddress}
                        label="Live Location"
                        helperText="Live location will auto-fill the address."
                        autoLocate={false}
                      />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Input
                          label="Latitude"
                          type="number"
                          step="any"
                          placeholder="Latitude"
                          value={companyLocation?.lat ?? ''}
                          onChange={(e) =>
                            setCompanyLocation((prev) => ({
                              lat: e.target.value === '' ? 0 : parseFloat(e.target.value),
                              lng: prev?.lng || 0,
                            }))
                          }
                        />
                        <Input
                          label="Longitude"
                          type="number"
                          step="any"
                          placeholder="Longitude"
                          value={companyLocation?.lng ?? ''}
                          onChange={(e) =>
                            setCompanyLocation((prev) => ({
                              lat: prev?.lat || 0,
                              lng: e.target.value === '' ? 0 : parseFloat(e.target.value),
                            }))
                          }
                        />
                        <Input
                          label="Radius (meters)"
                          type="number"
                          min={1}
                          placeholder="Radius"
                          value={companyRadius}
                          onChange={(e) => setCompanyRadius(Number(e.target.value) || 0)}
                        />
                      </div>
                      <div className="flex justify-end pt-2">
                        <Button onClick={onCompanyLocationSave} isLoading={isCompanySaving}>
                          Save Location
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              )}
            </>
          )}

          {/* ── Security ─────────────────────────────────── */}
          {/* Security section is temporarily hidden for all roles except SUPER_ADMIN. */}
          {isSuperAdmin && activeTab === 'security' && (
            <Card className="animate-fadeIn" style={{ animationDelay: '150ms' }}>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-md shadow-purple-500/20">
                  <Lock className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-base font-semibold">Change Password</h2>
                  <p className="text-xs text-muted-foreground">Update your security credentials</p>
                </div>
              </div>

              {/* security tips banner */}
              <div className="mb-4 p-3 rounded-lg bg-teal-500/10 border border-teal-500/20 text-sm text-teal-600 dark:text-teal-400 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>Use a strong password of at least 8 characters with letters, numbers and symbols.</span>
              </div>

              <form onSubmit={submitPassword(onPasswordSubmit)} className="space-y-4">
                {/* current password */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Current Password</label>
                  <div className="relative">
                    <Input
                      type={showCurrent ? 'text' : 'password'}
                      placeholder="Enter current password"
                      error={passwordErrors.currentPassword?.message}
                      {...regPassword('currentPassword')}
                      className="pr-10"
                    />
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <EyeToggle show={showCurrent} onToggle={() => setShowCurrent(!showCurrent)} />
                    </div>
                  </div>
                  {passwordErrors.currentPassword && <p className="text-xs text-destructive">{passwordErrors.currentPassword.message}</p>}
                </div>

                <Separator />

                {/* new password */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">New Password</label>
                  <div className="relative">
                    <Input
                      type={showNew ? 'text' : 'password'}
                      placeholder="Enter new password"
                      error={passwordErrors.newPassword?.message}
                      {...regPassword('newPassword')}
                      className="pr-10"
                    />
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <EyeToggle show={showNew} onToggle={() => setShowNew(!showNew)} />
                    </div>
                  </div>
                  {passwordErrors.newPassword && <p className="text-xs text-destructive">{passwordErrors.newPassword.message}</p>}
                </div>

                {/* confirm password */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Confirm New Password</label>
                  <div className="relative">
                    <Input
                      type={showConfirm ? 'text' : 'password'}
                      placeholder="Confirm new password"
                      error={passwordErrors.confirmPassword?.message}
                      {...regPassword('confirmPassword')}
                      className="pr-10"
                    />
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <EyeToggle show={showConfirm} onToggle={() => setShowConfirm(!showConfirm)} />
                    </div>
                  </div>
                  {passwordErrors.confirmPassword && <p className="text-xs text-destructive">{passwordErrors.confirmPassword.message}</p>}
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" isLoading={isLoading} leftIcon={<Lock className="w-4 h-4" />}>
                    Update Password
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* ── Notifications ────────────────────────────── */}
          {activeTab === 'notifications' && (
            <Card className="animate-fadeIn" style={{ animationDelay: '150ms' }}>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-md shadow-amber-500/20">
                  <Bell className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-base font-semibold">Notification Preferences</h2>
                  <p className="text-xs text-muted-foreground">Choose how you receive alerts</p>
                </div>
              </div>

              <div className="space-y-3">
                {notifItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/30 hover:bg-muted/50 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                    </div>

                    {/* Accessible toggle switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={notifPrefs[item.key]}
                      onClick={() =>
                        setNotifPrefs((prev: typeof defaultNotifPrefs) => ({ ...prev, [item.key]: !prev[item.key] }))
                      }
                      className={cn(
                        'relative w-11 h-6 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
                        notifPrefs[item.key] ? 'bg-teal-500' : 'bg-muted-foreground/30'
                      )}
                    >
                      <span
                        className={cn(
                          'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300',
                          notifPrefs[item.key] ? 'translate-x-5' : 'translate-x-0'
                        )}
                      />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-6">
                <Button onClick={saveNotifPrefs} leftIcon={<Save className="w-4 h-4" />}>
                  Save Preferences
                </Button>
              </div>
            </Card>
          )}

          {/* ── Appearance ───────────────────────────────── */}
          {activeTab === 'appearance' && (
            <Card className="animate-fadeIn" style={{ animationDelay: '150ms' }}>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center shadow-md shadow-teal-500/20">
                  <Palette className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-base font-semibold">Appearance Settings</h2>
                  <p className="text-xs text-muted-foreground">Customize the look and feel</p>
                </div>
              </div>

              <div className="space-y-6">
                {/* Theme selector */}
                <div>
                  <label className="text-sm font-medium block mb-3">Theme</label>
                  <div className="grid grid-cols-3 gap-3">
                    {themeOptions.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleThemeChange(t.id)}
                        className={cn(
                          'p-4 rounded-xl border-2 transition-all duration-200 hover:scale-[1.02] active:scale-95 group',
                          appearance.theme === t.id
                            ? 'border-teal-500 shadow-md shadow-teal-500/20 bg-teal-500/5'
                            : 'border-border hover:border-teal-500/40'
                        )}
                      >
                        <div className={cn('w-full h-12 rounded-lg mb-3', t.preview)} />
                        <div className="flex items-center justify-center gap-2">
                          <t.icon
                            className={cn(
                              'w-3.5 h-3.5 transition-colors',
                              appearance.theme === t.id ? 'text-teal-500' : 'text-muted-foreground'
                            )}
                          />
                          <span
                            className={cn(
                              'text-xs font-semibold transition-colors',
                              appearance.theme === t.id ? 'text-teal-500' : 'text-muted-foreground'
                            )}
                          >
                            {t.label}
                          </span>
                          {appearance.theme === t.id && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-teal-500" />
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Language */}
                <Select
                  label="Language"
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'hi', label: 'हिन्दी (Hindi)' },

                  ]}
                  value={appearance.language}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    handleLanguageChange(e.target.value)
                  }
                />

                {/* Date Format */}
                <Select
                  label="Date Format"
                  options={[
                    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (31/12/2024)' },
                    { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY (12/31/2024)' },
                    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (2024-12-31)' },
                  ]}
                  value={appearance.dateFormat}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    handleDateFormatChange(e.target.value)
                  }
                />
              </div>

              {/* <div className="flex justify-end pt-6">
                <Button onClick={saveAppearance} leftIcon={<Save className="w-4 h-4" />}>
                  Save Changes
                </Button>
              </div> */}
            </Card>
          )}

          {/* ── Overtime Settings ─────────────────────────── */}
          {activeTab === 'overtime' && (isSuperAdmin || isCompanyAdmin) && (
            <Card className="animate-fadeIn" style={{ animationDelay: '150ms' }}>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center shadow-md shadow-teal-500/20">
                  <Clock className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-base font-semibold">Overtime Settings</h2>
                  <p className="text-xs text-muted-foreground">Configure overtime parameters and approval workflow</p>
                </div>
              </div>

              <div className="space-y-6">
                {/* Enable Overtime Switch */}
                <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/30 hover:bg-muted/50 transition-colors">
                  <div>
                    <p className="text-sm font-medium">Enable Overtime Calculation</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Automatically calculate extra hours worked by employees</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOvertimeEnabled}
                    onClick={() => setIsOvertimeEnabled(!isOvertimeEnabled)}
                    className={cn(
                      'relative w-11 h-6 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
                      isOvertimeEnabled ? 'bg-teal-500' : 'bg-muted-foreground/30'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300',
                        isOvertimeEnabled ? 'translate-x-5' : 'translate-x-0'
                      )}
                    />
                  </button>
                </div>

                {isOvertimeEnabled && (
                  <div className="space-y-5 animate-fadeIn">
                    <Separator />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <Input
                        label="Minimum Overtime Threshold (Minutes)"
                        type="number"
                        min={0}
                        placeholder="e.g. 60"
                        hint="Minimum extra minutes required to qualify for overtime"
                        value={otMinMinutes}
                        onChange={(e) => setOtMinMinutes(Number(e.target.value) || 0)}
                      />
                      <Input
                        label="Overtime Rate Multiplier"
                        type="number"
                        step="0.1"
                        min={1.0}
                        placeholder="e.g. 1.5"
                        hint="Multiplier applied to employee's hourly base salary (e.g. 1.5x)"
                        value={otMultiplier}
                        onChange={(e) => setOtMultiplier(Number(e.target.value) || 1.0)}
                      />
                    </div>

                    <Separator />

                    {/* Require Approval Switch */}
                    <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/30 hover:bg-muted/50 transition-colors">
                      <div>
                        <p className="text-sm font-medium">Require Manager Approval</p>
                        <p className="text-xs text-muted-foreground mt-0.5">Overtime hours must be approved by a manager before adding to payroll</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={otApprovalRequired}
                        onClick={() => setOtApprovalRequired(!otApprovalRequired)}
                        className={cn(
                          'relative w-11 h-6 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
                          otApprovalRequired ? 'bg-teal-500' : 'bg-muted-foreground/30'
                        )}
                      >
                        <span
                          className={cn(
                            'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300',
                            otApprovalRequired ? 'translate-x-5' : 'translate-x-0'
                          )}
                        />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-6">
                <Button onClick={onOvertimeSave} isLoading={isOvertimeSaving} leftIcon={<Save className="w-4 h-4" />}>
                  Save Settings
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
