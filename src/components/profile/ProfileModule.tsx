import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Bookmark,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  FileText,
  HardDrive,
  Heart,
  HelpCircle,
  ImagePlus,
  Info,
  KeyRound,
  LogIn,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  User,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { CURRENT_APP_VERSION } from '../../data/appUpdates';
import { normalizeArabicForSearch } from '../../data/libraryValidation';
import { getTranslations } from '../../i18n/translations';
import { api } from '../../services/api';
import {
  getAudioCachedSurahNumbers,
  getOfflineSurahNumbers,
} from '../../services/offlineQuran';
import { usePWAInstall } from '../../services/pwa';
import type { BookmarkType } from '../../types/noor';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { navigateToInstallCenter } from '../../utils/installRoute';
import {
  PROFILE_NAME_MAX,
  PROFILE_NAME_MIN,
  loadImageDimensionsFromFile,
  sanitizeDisplayNameInput,
  validateProfileDisplayName,
  validateProfileImageFile,
} from '../../utils/profileImage';
import {
  copyToClipboard,
  formatSavedItemShareText,
  shareIslamicText,
} from '../../utils/shareUtils';
import {
  DetailSubpageHeader,
  MenuCategoryGroup,
  MenuListRow,
} from '../settings/MenuListUI';
import { QalbInfoSubpage } from '../settings/QalbInfoSubpages';
import { EmptyState, SurfaceCard } from '../ui/CommonUI';
import { ImageCropperModal } from './ImageCropperModal';
import { UserAvatar } from './UserAvatar';

type ProfileSubView =
  | 'index'
  | 'edit-profile'
  | 'account'
  | 'backup'
  | 'saved'
  | 'install'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'help';

type DraftAvatarAction =
  | { mode: 'unchanged' }
  | { mode: 'set'; dataUrl: string }
  | { mode: 'remove' };

interface CropSessionState {
  img: HTMLImageElement;
  objectUrl: string;
  width: number;
  height: number;
}

export function ProfileModule() {
  const {
    preferences,
    prayerTimes,
    setActiveTab,
    openSettingsSection,
    bookmarks,
    toggleBookmark,
    favorites,
    toggleFavorite,
    readingProgress,
    openSurah,
    openTool,
    openWhatsNewCenter,
    unreadAnnouncementsCount,
    prayerLogs,
    tasbihItems,
    quizAttempts,
    learningProgress,
    isOnline,
    syncStatus,
    lastSyncedAt,
    authUser,
    authConfig,
    authLoading,
    authError,
    clearAuthError,
    pendingMergeSummary,
    loginWithEmail,
    registerWithEmail,
    loginWithGooglePopup,
    logoutAccount,
    deleteAccount,
    confirmGuestMerge,
    dismissGuestMergeAndUseCloud,
    syncNow,
    profileDisplayName,
    hasCustomProfileName,
    profileAvatarUrl,
    updateUserProfile,
    appConfig,
    isFeatureEnabled,
    isToolEnabled,
    openAdminControlPanel,
    claimInitialAdmin,
  } = useNoor();
  const t = getTranslations(preferences.language);
  const lang = preferences.language;
  const { isNativeApp, isStandalone, isIos, canPromptNative, promptInstall } = usePWAInstall();

  const [subView, setSubView] = useState<ProfileSubView>('index');
  const [savedCollection, setSavedCollection] = useState<'bookmarks' | 'favorites'>('bookmarks');
  const [bookmarkFilter, setBookmarkFilter] = useState<'all' | BookmarkType>('all');
  const [savedSearch, setSavedSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const [installHelpMode, setInstallHelpMode] = useState<
    'ios_instructions' | 'manual_instructions' | null
  >(null);

  const [offlineSurahCount, setOfflineSurahCount] = useState(4);
  const [audioSurahCount, setAudioSurahCount] = useState(0);

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [accountNotice, setAccountNotice] = useState<string | null>(null);
  const [canClaimAdminSetup, setCanClaimAdminSetup] = useState(false);

  // Account Deletion state
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deletePasswordInput, setDeletePasswordInput] = useState('');
  const [deleteEmailInput, setDeleteEmailInput] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Edit Profile draft state
  const uploadInputRef = React.useRef<HTMLInputElement | null>(null);
  const cameraInputRef = React.useRef<HTMLInputElement | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftNameTouched, setDraftNameTouched] = useState(false);
  const [draftAvatarAction, setDraftAvatarAction] = useState<DraftAvatarAction>({
    mode: 'unchanged',
  });
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [editProfileError, setEditProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState<string | null>(null);
  const [cropSession, setCropSession] = useState<CropSessionState | null>(null);

  const closeCropSession = () => {
    setCropSession((prev) => {
      if (prev?.objectUrl) {
        URL.revokeObjectURL(prev.objectUrl);
      }
      return null;
    });
  };

  useEffect(() => {
    return () => {
      if (cropSession?.objectUrl) {
        URL.revokeObjectURL(cropSession.objectUrl);
      }
    };
  }, [cropSession]);

  const openEditProfileScreen = () => {
    setDraftName(hasCustomProfileName ? profileDisplayName : '');
    setDraftNameTouched(false);
    setDraftAvatarAction({ mode: 'unchanged' });
    setPhotoError(null);
    setEditProfileError(null);
    setProfileSavedNotice(null);
    closeCropSession();
    setSubView('edit-profile');
  };

  const handleCancelEditProfile = () => {
    closeCropSession();
    setPhotoError(null);
    setEditProfileError(null);
    setDraftAvatarAction({ mode: 'unchanged' });
    setDraftNameTouched(false);
    setSubView('index');
  };

  const handlePhotoFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    // Reset input so choosing the same file again re-fires onChange
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setEditProfileError(null);
    const fileCheck = validateProfileImageFile(file);
    if (!fileCheck.ok) {
      setPhotoError(fileCheck.error);
      return;
    }

    try {
      const loaded = await loadImageDimensionsFromFile(file);
      closeCropSession();
      setCropSession(loaded);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Unable to load the selected photo.'
      );
    }
  };

  const effectiveDraftAvatar = useMemo(() => {
    if (draftAvatarAction.mode === 'remove') return null;
    if (draftAvatarAction.mode === 'set') return draftAvatarAction.dataUrl;
    return profileAvatarUrl;
  }, [draftAvatarAction, profileAvatarUrl]);

  const draftNameValidation = useMemo(
    () => validateProfileDisplayName(draftName),
    [draftName]
  );

  const handleSaveEditProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setDraftNameTouched(true);
    setEditProfileError(null);
    setPhotoError(null);

    if (!draftNameValidation.ok) {
      setEditProfileError(draftNameValidation.error);
      return;
    }

    setSavingProfile(true);
    try {
      const res = await updateUserProfile({
        displayName: draftNameValidation.value,
        avatarDataUrl:
          draftAvatarAction.mode === 'set'
            ? draftAvatarAction.dataUrl
            : draftAvatarAction.mode === 'remove'
              ? null
              : undefined,
      });
      if (!res.ok) {
        setEditProfileError(res.error ?? 'Unable to save profile changes.');
        return;
      }
      setDraftAvatarAction({ mode: 'unchanged' });
      setProfileSavedNotice('Profile updated and saved.');
      setSubView('index');
      setTimeout(() => setProfileSavedNotice(null), 3500);
    } finally {
      setSavingProfile(false);
    }
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      const [sSet, aSet] = await Promise.all([
        getOfflineSurahNumbers(),
        Promise.resolve(getAudioCachedSurahNumbers()),
      ]);
      if (active) {
        setOfflineSurahCount(sSet.size);
        setAudioSurahCount(aSet.size);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const todayKey = getLocationDateKey(
    prayerTimes?.timezone ?? preferences.location.timezone
  );
  const todayLog = prayerLogs[todayKey];
  const todayPrayersDone = todayLog
    ? [
        todayLog.fajr,
        todayLog.dhuhr,
        todayLog.asr,
        todayLog.maghrib,
        todayLog.isha,
      ].filter(Boolean).length
    : 0;

  const totalTasbihLifetime = useMemo(
    () => tasbihItems.reduce((sum, item) => sum + item.totalLifetime, 0),
    [tasbihItems]
  );

  const filteredSavedItems = useMemo(() => {
    const sourceList = savedCollection === 'bookmarks' ? bookmarks : favorites;
    const qRaw = savedSearch.trim();
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    return sourceList.filter((item) => {
      if (bookmarkFilter !== 'all' && item.type !== bookmarkFilter) return false;
      if (!qRaw) return true;
      return (
        item.title.toLowerCase().includes(qLower) ||
        item.subtitle.toLowerCase().includes(qLower) ||
        (item.translation?.toLowerCase().includes(qLower) ?? false) ||
        (item.translation?.includes(qRaw) ?? false) ||
        (item.reference?.toLowerCase().includes(qLower) ?? false) ||
        (item.arabic?.includes(qRaw) ?? false) ||
        (qNormAr.length > 0 &&
          Boolean(item.arabic) &&
          normalizeArabicForSearch(item.arabic!).includes(qNormAr))
      );
    });
  }, [savedCollection, bookmarks, favorites, bookmarkFilter, savedSearch]);

  const handleInstallClick = async () => {
    if (isNativeApp) return;
    const outcome = await promptInstall();
    if (outcome === 'ios_instructions' || outcome === 'manual_instructions') {
      setInstallHelpMode(outcome);
    }
  };

  useEffect(() => {
    if (subView !== 'account' || authUser) {
      setCanClaimAdminSetup(false);
      return;
    }
    const candidate = emailInput.trim().toLowerCase();
    if (!candidate.includes('@') || !candidate.includes('.')) {
      setCanClaimAdminSetup(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      void api.auth
        .getAdminSetupStatus(candidate)
        .then((res) => {
          if (active) setCanClaimAdminSetup(Boolean(res.canClaimInitialPassword));
        })
        .catch(() => {
          if (active) setCanClaimAdminSetup(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [subView, authUser, emailInput]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setAccountNotice(null);
    if (canClaimAdminSetup) {
      const ok = await claimInitialAdmin({
        email: emailInput,
        name: nameInput.trim() || undefined,
        password: passwordInput,
      });
      if (ok) {
        setPasswordInput('');
        setCanClaimAdminSetup(false);
        setAccountNotice('Administrator account initialized and signed in.');
      }
      return;
    }
    if (authTab === 'login') {
      const ok = await loginWithEmail(emailInput, passwordInput);
      if (ok) {
        setPasswordInput('');
        setAccountNotice('Signed in and synchronized.');
      }
    } else {
      const ok = await registerWithEmail(nameInput, emailInput, passwordInput);
      if (ok) {
        setPasswordInput('');
        setAccountNotice('Account created and linked safely.');
      }
    }
  };

  const handlePasswordResetCheck = async () => {
    clearAuthError();
    setAccountNotice(null);
    if (!emailInput.trim()) {
      setAccountNotice('Enter your email above to check password reset availability.');
      return;
    }
    try {
      await api.auth.requestPasswordReset(emailInput.trim());
      setAccountNotice('Password reset instructions sent.');
    } catch (err) {
      setAccountNotice(
        err instanceof Error
          ? err.message
          : 'Automated reset email is not configured on this server yet.'
      );
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountNotice(null);
    try {
      await api.auth.changePassword({
        currentPassword: currentPasswordInput || undefined,
        newPassword: newPasswordInput,
      });
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setShowChangePassword(false);
      setAccountNotice('Account password updated securely.');
    } catch (err) {
      setAccountNotice(
        err instanceof Error ? err.message : 'Unable to update password.'
      );
    }
  };

  const deleteCopy = useMemo(() => {
    if (lang === 'bn') {
      return {
        button: 'অ্যাকাউন্ট মুছে ফেলুন',
        heading: 'স্থায়ীভাবে ক্লাউড অ্যাকাউন্ট মুছুন',
        warning:
          'এটি স্থায়ী এবং ফিরিয়ে আনা যাবে না। আপনার প্রোফাইল, সেশন, সিঙ্ক করা বুকমার্ক, অগ্রগতি, নামাজ লগ, তাসবিহ, এআই স্কলার ইতিহাস এবং অ্যাকাউন্ট-সংযুক্ত পুশ নোটিফিকেশন মুছে ফেলা হবে।',
        localSafe:
          'আপনার ডিভাইসে থাকা গেস্ট ডেটা, অফলাইন কোরআন, ডাউনলোড করা PDF এবং আজান অডিও মুছে ফেলা হবে না।',
        passwordLabel: 'বর্তমান পাসওয়ার্ড',
        passwordPlaceholder: 'নিশ্চিত করতে বর্তমান পাসওয়ার্ড লিখুন',
        emailLabel: 'অ্যাকাউন্ট ইমেইল নিশ্চিত করুন',
        emailPlaceholder: 'আপনার নিবন্ধিত ইমেইল লিখুন',
        confirmLabel: 'নিশ্চিত করতে DELETE লিখুন',
        confirmPlaceholder: 'DELETE',
        submit: 'অ্যাকাউন্ট স্থায়ীভাবে মুছুন',
        submitting: 'মুছে ফেলা হচ্ছে...',
        cancel: 'বাতিল',
        confirmMismatch: 'নিশ্চিত করতে ঠিক DELETE লিখুন।',
        passwordRequired: 'অনুগ্রহ করে আপনার বর্তমান পাসওয়ার্ড লিখুন।',
        emailMismatch: 'অনুগ্রহ করে আপনার সঠিক অ্যাকাউন্ট ইমেইল লিখুন।',
        success:
          'আপনার QALB ক্লাউড অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলা হয়েছে। আপনার লোকাল অফলাইন কোরআন এবং গেস্ট ডেটা এই ডিভাইসেই নিরাপদ আছে।',
        cantSignInLink: 'লগইন করতে পারছেন না? অ্যাকাউন্ট মুছতে অনুরোধ করুন',
      };
    }
    if (lang === 'ar') {
      return {
        button: 'حذف الحساب',
        heading: 'حذف الحساب السحابي نهائيًا',
        warning:
          'هذا الإجراء دائم ولا يمكن التراجع عنه. سيتم حذف ملفك الشخصي وجلساتك والإشارات المرجعية والتقدم وسجلات الصلاة والتسبيح ومحادثات المساعد الإسلامي واشتراكات الإشعارات المرتبطة بحسابك.',
        localSafe:
          'لن يتم حذف بيانات الضيف المحلية أو القرآن دون اتصال أو ملفات PDF المحملة أو أصوات الأذان على جهازك.',
        passwordLabel: 'كلمة المرور الحالية',
        passwordPlaceholder: 'أدخل كلمة المرور الحالية للتأكيد',
        emailLabel: 'تأكيد البريد الإلكتروني للحساب',
        emailPlaceholder: 'أدخل بريدك الإلكتروني المسجل',
        confirmLabel: 'اكتب DELETE للتأكيد',
        confirmPlaceholder: 'DELETE',
        submit: 'حذف الحساب نهائيًا',
        submitting: 'جارٍ الحذف...',
        cancel: 'إلغاء',
        confirmMismatch: 'يرجى كتابة DELETE للتأكيد.',
        passwordRequired: 'يرجى إدخال كلمة المرور الحالية.',
        emailMismatch: 'يرجى إدخال بريدك الإلكتروني المسجل بدقة.',
        success:
          'تم حذف حسابك السحابي في QALB نهائيًا. لا تزال بياناتك المحلية والقرآن دون اتصال محفوظة على هذا الجهاز.',
        cantSignInLink: 'لا يمكنك تسجيل الدخول؟ اطلب حذف الحساب',
      };
    }
    return {
      button: 'Delete Account',
      heading: 'Permanently Delete Cloud Account',
      warning:
        'This action is permanent and cannot be undone. Your profile, active sessions, synced bookmarks, progress, prayer logs, Tasbih counts, AI Scholar chat history, and account-linked push subscriptions will be deleted from the server.',
      localSafe:
        'Your local Guest Mode data, offline Quran, downloaded PDFs, and saved Adhan audio on this device will not be removed.',
      passwordLabel: 'Current password',
      passwordPlaceholder: 'Enter current password to confirm',
      emailLabel: 'Confirm account email',
      emailPlaceholder: 'Enter your exact account email',
      confirmLabel: 'Type DELETE to confirm',
      confirmPlaceholder: 'DELETE',
      submit: 'Permanently Delete Account',
      submitting: 'Deleting account...',
      cancel: 'Cancel',
      confirmMismatch: 'Please type DELETE to confirm permanent deletion.',
      passwordRequired: 'Please enter your current password.',
      emailMismatch: 'Please enter your exact registered account email address.',
      success:
        'Your QALB cloud account has been permanently deleted. Your local offline Quran and guest data remain on this device.',
      cantSignInLink: "Can't sign in? Request account deletion",
    };
  }, [lang]);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    setDeleteError(null);
    setAccountNotice(null);

    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError(deleteCopy.confirmMismatch);
      return;
    }

    if (authUser.hasPassword) {
      if (!deletePasswordInput) {
        setDeleteError(deleteCopy.passwordRequired);
        return;
      }
    } else if (deleteEmailInput.trim().toLowerCase() !== authUser.email.trim().toLowerCase()) {
      setDeleteError(deleteCopy.emailMismatch);
      return;
    }

    setDeletingAccount(true);
    const res = await deleteAccount({
      confirm: 'DELETE',
      currentPassword: authUser.hasPassword ? deletePasswordInput : undefined,
      confirmEmail: authUser.hasPassword ? undefined : deleteEmailInput.trim().toLowerCase(),
    });
    setDeletingAccount(false);

    if (!res.ok) {
      setDeleteError(res.error || 'Unable to delete account right now.');
      return;
    }

    setShowDeleteAccount(false);
    setDeletePasswordInput('');
    setDeleteEmailInput('');
    setDeleteConfirmText('');
    setDeleteError(null);
    setShowChangePassword(false);
    setAccountNotice(deleteCopy.success);
  };

  const handleCopySaved = async (item: {
    id: string;
    title: string;
    subtitle?: string;
    arabic?: string;
    translation?: string;
    reference?: string;
  }) => {
    const res = await copyToClipboard(formatSavedItemShareText(item));
    if (res.ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } else if (res.error) {
      setShareNote(res.error);
      setTimeout(() => setShareNote(null), 2500);
    }
  };

  const handleShareSaved = async (item: {
    title: string;
    subtitle?: string;
    arabic?: string;
    translation?: string;
    reference?: string;
  }) => {
    const res = await shareIslamicText({
      title: item.title,
      text: formatSavedItemShareText(item),
    });
    if (res.method === 'clipboard') {
      setShareNote('Copied to clipboard for sharing.');
      setTimeout(() => setShareNote(null), 2500);
    } else if (res.method === 'failed' && res.error) {
      setShareNote(res.error);
      setTimeout(() => setShareNote(null), 2500);
    }
  };

  const backToProfileLabel =
    lang === 'bn' ? 'প্রোফাইল' : lang === 'ar' ? 'الملف الشخصي' : 'Profile';

  const getSubViewMeta = (
    view: Exclude<ProfileSubView, 'index'>
  ): { title: string; subtitle: string } => {
    switch (view) {
      case 'edit-profile':
        return {
          title: 'Edit Profile',
          subtitle: 'Update your circular profile photo and display name across QALB',
        };
      case 'account':
        return {
          title: authUser ? 'Personal Information & Account' : 'Sign In or Create Account',
          subtitle: authUser
            ? `${authUser.email} · ${authUser.authProvider === 'google' ? 'Google Account' : 'Email Account'}`
            : 'Optional cloud sync while keeping full local offline access',
        };
      case 'backup':
        return {
          title: 'Backup, Sync & Offline Sanctuary',
          subtitle: 'Cloud account sync status and IndexedDB offline storage summary',
        };
      case 'saved':
        return {
          title: 'Saved Items & Bookmarks',
          subtitle: `${bookmarks.length} Bookmarks · ${favorites.length} Favorites stored on device`,
        };
      case 'install':
        return {
          title: 'Install & Share QALB',
          subtitle: 'Install QALB as an offline-ready app on iPhone, Android, or Desktop',
        };
      case 'about':
        return {
          title: 'About QALB',
          subtitle: 'Official brand mission, version info, and verified Islamic engines',
        };
      case 'privacy':
        return {
          title: 'Privacy Policy',
          subtitle: 'Local-first IndexedDB storage and zero analytics tracking',
        };
      case 'terms':
        return {
          title: 'Terms & Conditions',
          subtitle: 'Verified Quran/Hadith attribution and open print licensing',
        };
      case 'help':
        return {
          title: 'Help & Support',
          subtitle: 'Offline access, push alerts setup, and troubleshooting tips',
        };
    }
  };

  if (subView !== 'index') {
    const meta = getSubViewMeta(subView);
    return (
      <div className="max-w-3xl mx-auto pb-12">
        <div className="rounded-[28px] bg-[#FDFBF7]/96 dark:bg-[#08152C]/92 border border-[#E5E9F0] dark:border-sky-400/18 p-4 sm:p-6 shadow-[0_14px_38px_-24px_rgba(9,43,103,0.16)] space-y-5">
          <DetailSubpageHeader
            title={meta.title}
            subtitle={meta.subtitle}
            backLabel={backToProfileLabel}
            onBack={() =>
              subView === 'edit-profile' ? handleCancelEditProfile() : setSubView('index')
            }
            testId="profile-back-btn"
          />

          {/* EDIT PROFILE SUBPAGE */}
          {subView === 'edit-profile' && (
            <form
              onSubmit={(e) => void handleSaveEditProfile(e)}
              className="space-y-5"
              noValidate
            >
              <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <div className="relative shrink-0">
                    <UserAvatar
                      size="xl"
                      src={effectiveDraftAvatar}
                      name={draftName.trim() || profileDisplayName}
                      showInitials={Boolean(authUser || draftName.trim() || hasCustomProfileName)}
                    />
                  </div>

                  <div className="flex-1 min-w-0 text-center sm:text-start space-y-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#092B67] dark:text-[#FDFBF7]">
                        Profile Picture
                      </h3>
                      <p className="text-xs text-[#5C728A] dark:text-[#8FB0D4] mt-0.5">
                        Upload JPG, JPEG, PNG, or WebP (max 10 MB). Cropped 1:1 &amp; compressed automatically.
                      </p>
                    </div>

                    <input
                      ref={uploadInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      data-testid="edit-profile-file-input"
                      onChange={(e) => void handlePhotoFileSelected(e)}
                      className="sr-only"
                    />
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="user"
                      data-testid="edit-profile-camera-input"
                      onChange={(e) => void handlePhotoFileSelected(e)}
                      className="sr-only"
                    />

                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        data-testid="edit-profile-upload-btn"
                        onClick={() => uploadInputRef.current?.click()}
                        className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-[#092B67] via-[#0B6878] to-[#0D9488] text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm cursor-pointer hover:brightness-105"
                      >
                        <ImagePlus className="h-4 w-4" />
                        <span>{effectiveDraftAvatar ? 'Change Photo' : 'Upload Photo'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="edit-profile-camera-btn"
                        onClick={() => cameraInputRef.current?.click()}
                        className="min-h-[44px] px-3.5 rounded-2xl border border-[#DCE3EC] dark:border-sky-400/25 bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] text-[#092B67] dark:text-[#F0F7FF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="h-4 w-4" />
                        <span>Camera</span>
                      </button>

                      {effectiveDraftAvatar && (
                        <button
                          type="button"
                          data-testid="edit-profile-remove-photo-btn"
                          onClick={() => {
                            setPhotoError(null);
                            setDraftAvatarAction({ mode: 'remove' });
                          }}
                          className="min-h-[44px] px-3.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Remove Photo</span>
                        </button>
                      )}
                    </div>

                    {photoError && (
                      <p
                        role="alert"
                        data-testid="edit-profile-photo-error"
                        className="text-xs font-medium text-rose-600 dark:text-rose-300"
                      >
                        {photoError}
                      </p>
                    )}
                  </div>
                </div>
              </SurfaceCard>

              <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-[#092B67] dark:text-[#FDFBF7]">
                  Personal Information
                </h3>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="edit-profile-display-name"
                      className="text-xs font-semibold text-[#0C1E38] dark:text-[#E2EEFF]"
                    >
                      Display Name
                    </label>
                    <span className="text-[11px] font-mono-num text-[#5C728A] dark:text-[#8FB0D4]">
                      {Array.from(draftName).length}/{PROFILE_NAME_MAX}
                    </span>
                  </div>
                  <input
                    id="edit-profile-display-name"
                    data-testid="edit-profile-name-input"
                    type="text"
                    required
                    minLength={PROFILE_NAME_MIN}
                    maxLength={PROFILE_NAME_MAX}
                    value={draftName}
                    onChange={(e) => {
                      setDraftName(sanitizeDisplayNameInput(e.target.value));
                      setEditProfileError(null);
                    }}
                    onBlur={() => setDraftNameTouched(true)}
                    placeholder="Enter your display name"
                    className="w-full min-h-[46px] rounded-2xl border border-[#DCE3EC] dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3.5 text-sm text-[#0C1E38] dark:text-[#F0F7FF] focus:outline-none focus:ring-2 focus:ring-[#0B6878]"
                  />
                  {draftNameTouched && !draftNameValidation.ok && (
                    <p
                      role="alert"
                      data-testid="edit-profile-name-error"
                      className="text-xs font-medium text-rose-600 dark:text-rose-300"
                    >
                      {draftNameValidation.error}
                    </p>
                  )}
                </div>

                {authUser ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-profile-email-readonly"
                      className="block text-xs font-semibold text-[#0C1E38] dark:text-[#E2EEFF]"
                    >
                      Email Address
                    </label>
                    <input
                      id="edit-profile-email-readonly"
                      type="email"
                      readOnly
                      value={authUser.email}
                      className="w-full min-h-[44px] rounded-2xl border border-[#E5E9F0] dark:border-sky-400/20 bg-[#F1F3F6] dark:bg-[#0D1E3A] px-3.5 text-sm text-[#5C728A] dark:text-[#98B4D4]"
                    />
                    <p className="text-[11px] text-[#5C728A] dark:text-[#8FB0D4]">
                      Managed by your signed-in {authUser.authProvider === 'google' ? 'Google' : 'QALB'} account.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#E5E9F0] dark:border-sky-400/20 bg-[#F1F3F6]/80 dark:bg-[#0D1E3A]/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#092B67] dark:text-[#F0F7FF]">
                        Local Sanctuary Profile
                      </p>
                      <p className="text-[11px] text-[#5C728A] dark:text-[#8FB0D4]">
                        Your display name and photo stay saved on this device even offline.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubView('account')}
                      className="min-h-[38px] px-3 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] text-[11px] font-semibold text-[#092B67] dark:text-cyan-200 cursor-pointer"
                    >
                      Sign In for Cloud Sync
                    </button>
                  </div>
                )}

                {editProfileError && (
                  <div
                    role="alert"
                    data-testid="edit-profile-submit-error"
                    className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200"
                  >
                    {editProfileError}
                  </div>
                )}
              </SurfaceCard>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
                <button
                  type="button"
                  data-testid="edit-profile-cancel-btn"
                  onClick={handleCancelEditProfile}
                  className="min-h-[44px] sm:min-w-[120px] px-5 rounded-2xl border border-[#DCE3EC] dark:border-sky-400/25 bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] text-xs font-semibold text-[#092B67] dark:text-[#F0F7FF] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  data-testid="edit-profile-save-btn"
                  className="min-h-[44px] sm:min-w-[160px] px-6 rounded-2xl bg-gradient-to-r from-[#092B67] via-[#0B6878] to-[#0D9488] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_-8px_rgba(11,104,120,0.55)] disabled:opacity-60 cursor-pointer hover:brightness-105"
                >
                  <Check className="h-4 w-4" />
                  <span>{savingProfile ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>

              <ImageCropperModal
                open={Boolean(cropSession)}
                imageElement={cropSession?.img ?? null}
                imageUrl={cropSession?.objectUrl ?? null}
                naturalWidth={cropSession?.width ?? 1}
                naturalHeight={cropSession?.height ?? 1}
                onCancel={closeCropSession}
                onConfirm={(compressedDataUrl) => {
                  setDraftAvatarAction({ mode: 'set', dataUrl: compressedDataUrl });
                  closeCropSession();
                }}
              />
            </form>
          )}

          {/* ACCOUNT / PERSONAL INFO SUBPAGE */}
          {subView === 'account' && (
            <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <UserAvatar
                    size="md"
                    src={profileAvatarUrl}
                    name={profileDisplayName}
                    showInitials={hasCustomProfileName}
                  />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {authUser ? profileDisplayName : t.profile.accountTitle}
                    </h3>
                    <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                      {authUser
                        ? `${authUser.email} · ${authUser.authProvider === 'google' ? 'Google' : 'Email'}`
                        : t.profile.guestBadge}
                    </p>
                  </div>
                </div>

                {authUser && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={openEditProfileScreen}
                      className="min-h-[38px] px-3 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] text-xs font-semibold text-[#092B67] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Profile</span>
                    </button>
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => void syncNow()}
                      className="min-h-[38px] px-3.5 rounded-xl border border-sky-400/35 bg-sky-500/12 text-xs font-semibold text-sky-700 dark:text-sky-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{t.profile.syncNowBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void logoutAccount()}
                      className="min-h-[38px] px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t.profile.logoutBtn}</span>
                    </button>
                  </div>
                )}
              </div>

              {(authError || accountNotice) && (
                <div className="rounded-xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2.5 text-xs text-[#0C1E38] dark:text-sky-100 flex items-center justify-between gap-2">
                  <span>{authError || accountNotice}</span>
                  <button
                    type="button"
                    onClick={() => {
                      clearAuthError();
                      setAccountNotice(null);
                    }}
                    className="text-xs underline cursor-pointer shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {authUser ? (
                <div className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-sky-300/40 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] p-3">
                      <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">Display Name</span>
                      <p className="font-semibold text-sm text-[#0C1E38] dark:text-[#F0F7FF] mt-0.5">
                        {authUser.name}
                      </p>
                    </div>
                    <div className="rounded-xl border border-sky-300/40 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] p-3">
                      <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">Account Email</span>
                      <p className="font-semibold text-sm text-[#0C1E38] dark:text-[#F0F7FF] mt-0.5 truncate">
                        {authUser.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
                    <span>{t.profile.logoutNote}</span>
                    {lastSyncedAt && (
                      <span className="font-mono-num">
                        Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowChangePassword((v) => !v)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-300/60 dark:border-sky-400/25 px-3.5 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>
                      {authUser.hasPassword ? 'Change Account Password' : 'Set Local Password'}
                    </span>
                  </button>

                  {showChangePassword && (
                    <form
                      onSubmit={(e) => void handleChangePassword(e)}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1"
                    >
                      {authUser.hasPassword && (
                        <input
                          type="password"
                          required
                          value={currentPasswordInput}
                          onChange={(e) => setCurrentPasswordInput(e.target.value)}
                          placeholder="Current password"
                          className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                        />
                      )}
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        placeholder="New password (8+ chars)"
                        className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                      />
                      <button
                        type="submit"
                        className="noor-btn-3d min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
                      >
                        Save Password
                      </button>
                    </form>
                  )}

                  {/* Danger Zone — Permanent Account Deletion */}
                  <div className="pt-3 border-t border-rose-500/20 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        data-testid="toggle-delete-account-btn"
                        onClick={() => {
                          setShowDeleteAccount((v) => !v);
                          setDeleteError(null);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{deleteCopy.button}</span>
                      </button>
                      <a
                        href={resolvePublicAsset('delete-account.html')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] underline text-[#5C7896] dark:text-[#86A4C4] hover:text-rose-700 dark:hover:text-rose-300"
                      >
                        {deleteCopy.cantSignInLink}
                      </a>
                    </div>

                    {showDeleteAccount && (
                      <form
                        data-testid="delete-account-form"
                        onSubmit={(e) => void handleDeleteAccount(e)}
                        className="rounded-2xl border border-rose-500/35 bg-rose-50/75 dark:bg-rose-950/35 p-4 space-y-3 text-xs"
                      >
                        <div className="space-y-1">
                          <h4 className="font-semibold text-sm text-rose-800 dark:text-rose-200">
                            {deleteCopy.heading}
                          </h4>
                          <p className="leading-relaxed text-rose-900/85 dark:text-rose-100/85">
                            {deleteCopy.warning}
                          </p>
                          <p className="leading-relaxed text-[#496584] dark:text-[#B4CCE6]">
                            {deleteCopy.localSafe}
                          </p>
                        </div>

                        {deleteError && (
                          <div
                            role="alert"
                            className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-800 dark:text-rose-200"
                          >
                            {deleteError}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {authUser.hasPassword ? (
                            <label className="space-y-1 block">
                              <span className="text-[11px] font-medium text-rose-900 dark:text-rose-200">
                                {deleteCopy.passwordLabel}
                              </span>
                              <input
                                type="password"
                                autoComplete="current-password"
                                required
                                value={deletePasswordInput}
                                onChange={(e) => setDeletePasswordInput(e.target.value)}
                                placeholder={deleteCopy.passwordPlaceholder}
                                className="w-full min-h-[42px] rounded-xl border border-rose-400/45 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                              />
                            </label>
                          ) : (
                            <label className="space-y-1 block">
                              <span className="text-[11px] font-medium text-rose-900 dark:text-rose-200">
                                {deleteCopy.emailLabel}
                              </span>
                              <input
                                type="email"
                                autoComplete="email"
                                required
                                value={deleteEmailInput}
                                onChange={(e) => setDeleteEmailInput(e.target.value)}
                                placeholder={deleteCopy.emailPlaceholder}
                                className="w-full min-h-[42px] rounded-xl border border-rose-400/45 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                              />
                            </label>
                          )}

                          <label className="space-y-1 block">
                            <span className="text-[11px] font-medium text-rose-900 dark:text-rose-200">
                              {deleteCopy.confirmLabel}
                            </span>
                            <input
                              type="text"
                              autoComplete="off"
                              required
                              value={deleteConfirmText}
                              onChange={(e) => setDeleteConfirmText(e.target.value)}
                              placeholder={deleteCopy.confirmPlaceholder}
                              className="w-full min-h-[42px] rounded-xl border border-rose-400/45 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <button
                            type="submit"
                            disabled={deletingAccount || authLoading}
                            data-testid="confirm-delete-account-btn"
                            className="min-h-[42px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>
                              {deletingAccount ? deleteCopy.submitting : deleteCopy.submit}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingAccount}
                            onClick={() => {
                              setShowDeleteAccount(false);
                              setDeleteError(null);
                              setDeletePasswordInput('');
                              setDeleteEmailInput('');
                              setDeleteConfirmText('');
                            }}
                            className="min-h-[42px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
                          >
                            {deleteCopy.cancel}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                    {t.profile.guestDescription}
                  </p>
                  <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                    <a
                      href={resolvePublicAsset('delete-account.html')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-[#0B6878] dark:hover:text-cyan-300"
                    >
                      {deleteCopy.cantSignInLink}
                    </a>
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20">
                      <button
                        type="button"
                        onClick={() => setAuthTab('login')}
                        className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          authTab === 'login'
                            ? 'bg-gradient-to-r from-[#092B67] to-[#0B6878] text-white shadow-sm'
                            : 'text-[#496584] dark:text-[#98B4D4]'
                        }`}
                      >
                        {t.profile.loginTab}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthTab('register')}
                        className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          authTab === 'register'
                            ? 'bg-gradient-to-r from-[#092B67] to-[#0B6878] text-white shadow-sm'
                            : 'text-[#496584] dark:text-[#98B4D4]'
                        }`}
                      >
                        {t.profile.registerTab}
                      </button>
                    </div>

                    {authConfig?.googleOAuthConfigured ? (
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={() => void loginWithGooglePopup()}
                        className="w-full sm:w-auto min-h-[40px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/30 bg-white dark:bg-[#0D1E3A] text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-sky-400/60 disabled:opacity-50 cursor-pointer text-center"
                      >
                        {t.profile.continueGoogle}
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                        Google Sign-In requires GOOGLE_CLIENT_ID &amp; GOOGLE_CLIENT_SECRET
                      </span>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => void handleAuthSubmit(e)}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    {canClaimAdminSetup && (
                      <div className="sm:col-span-2 rounded-xl border border-teal-500/30 bg-teal-500/10 px-3.5 py-2.5 text-xs text-teal-900 dark:text-teal-100">
                        First-run administrator setup: choose a strong password (8+ characters) to protect and activate your admin session.
                      </div>
                    )}
                    {(authTab === 'register' || canClaimAdminSetup) && (
                      <input
                        type="text"
                        required={authTab === 'register'}
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder={canClaimAdminSetup ? 'Admin display name (optional)' : t.profile.nameLabel}
                        aria-label={t.profile.nameLabel}
                        className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                      />
                    )}
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder={t.profile.emailLabel}
                      aria-label={t.profile.emailLabel}
                      className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={canClaimAdminSetup ? 'Create admin password (8+ chars)' : t.profile.passwordLabel}
                      aria-label={t.profile.passwordLabel}
                      className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                    />
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="noor-btn-3d min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {canClaimAdminSetup ? (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Set Admin Password &amp; Sign In</span>
                        </>
                      ) : authTab === 'login' ? (
                        <>
                          <LogIn className="h-3.5 w-3.5" />
                          <span>{t.profile.signInBtn}</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>{t.profile.createAccountBtn}</span>
                        </>
                      )}
                    </button>
                  </form>

                  {authTab === 'login' && (
                    <div className="flex items-center justify-between text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                      <button
                        type="button"
                        onClick={() => void handlePasswordResetCheck()}
                        className="underline hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                      {!isOnline && <span>Connect briefly to sign in or register.</span>}
                    </div>
                  )}
                </div>
              )}
            </SurfaceCard>
          )}

          {/* BACKUP & OFFLINE SANCTUARY SUBPAGE */}
          {subView === 'backup' && (
            <SurfaceCard accent="emerald" className="p-4 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shrink-0">
                    <HardDrive className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {t.profile.offlineDataTitle}
                    </h3>
                    <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                      IndexedDB local sanctuary ·{' '}
                      {isOnline ? t.status.online : t.status.offline}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    isOnline
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {isOnline ? <Cloud className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                  <span>
                    {syncStatus === 'syncing'
                      ? t.status.syncing
                      : !isOnline
                        ? t.status.offline
                        : syncStatus === 'sync_error'
                          ? 'Sync retry'
                          : t.status.synced}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-emerald-400/20 p-3 bg-emerald-50/50 dark:bg-[#09182D]">
                  <p className="font-mono-num text-lg font-bold text-emerald-700 dark:text-emerald-300">
                    {offlineSurahCount}
                  </p>
                  <p className="text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                    {t.profile.cachedSurahsCount}
                  </p>
                </div>
                <div className="rounded-xl border border-sky-400/20 p-3 bg-sky-50/50 dark:bg-[#09182D]">
                  <p className="font-mono-num text-lg font-bold text-sky-700 dark:text-sky-300">
                    {audioSurahCount}
                  </p>
                  <p className="text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                    {t.profile.cachedAudioCount}
                  </p>
                </div>
                <div className="rounded-xl border border-indigo-400/20 p-3 bg-indigo-50/50 dark:bg-[#09182D]">
                  <p className="font-mono-num text-lg font-bold text-indigo-700 dark:text-indigo-300">
                    {Object.keys(prayerLogs).length}
                  </p>
                  <p className="text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                    {t.profile.salahDaysLogged}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {authUser ? (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void syncNow()}
                    className="noor-btn-3d min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{t.profile.syncNowBtn}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSubView('account')}
                    className="noor-btn-3d min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Sign In to Enable Cloud Sync</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openSettingsSection('storage')}
                  className="min-h-[42px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
                >
                  Manage Offline Storage &amp; PDFs
                </button>
              </div>
            </SurfaceCard>
          )}

          {/* INSTALL APP SUBPAGE */}
          {subView === 'install' && (
            <SurfaceCard accent="sky" className="p-4 sm:p-6 islamic-lattice space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#092B67] to-[#0D9488] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {isNativeApp ? "You're using the QALB app" : t.profile.installTitle}
                    </h3>
                    {(isStandalone || isNativeApp) && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {t.profile.installedBadge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                    {isNativeApp
                      ? 'Offline Quran, prayer times, Qibla compass, and your saved data are already built into this app. No browser installation is needed.'
                      : t.profile.installSubtitle}
                  </p>
                </div>
              </div>

              {!isNativeApp && (
                <div className="flex flex-wrap items-center gap-2.5">
                  {!isStandalone && (
                    <button
                      type="button"
                      onClick={() => void handleInstallClick()}
                      className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {canPromptNative
                          ? t.profile.installButton
                          : isIos
                            ? t.profile.iosInstallTitle
                            : t.profile.installButton}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={navigateToInstallCenter}
                    className="min-h-[44px] px-3.5 rounded-xl border border-sky-300/60 dark:border-sky-400/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="h-4 w-4 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? 'ইনস্টল ও শেয়ার পেজ'
                        : lang === 'ar'
                          ? 'مركز التثبيت والمشاركة'
                          : 'Install & Share Center'}
                    </span>
                  </button>
                </div>
              )}

              {installHelpMode && (
                <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3.5 text-xs space-y-1.5 text-[#0C1E38] dark:text-sky-100">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      {installHelpMode === 'ios_instructions'
                        ? t.profile.iosInstallTitle
                        : t.profile.installTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInstallHelpMode(null)}
                      className="text-xs underline cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {installHelpMode === 'ios_instructions' ? (
                    <div className="space-y-1 text-[#35506E] dark:text-sky-100/80">
                      <p>{t.profile.iosInstallStep1}</p>
                      <p>{t.profile.iosInstallStep2}</p>
                    </div>
                  ) : (
                    <p className="text-[#35506E] dark:text-sky-100/80">
                      {t.profile.manualInstallHint}
                    </p>
                  )}
                </div>
              )}
            </SurfaceCard>
          )}

          {/* SAVED ITEMS / BOOKMARKS SUBPAGE */}
          {subView === 'saved' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#5C7896] dark:text-[#86A4C4]">
                  {authUser
                    ? 'Stored locally in IndexedDB and synced to your personal account.'
                    : 'Stored locally offline in IndexedDB and SQLite guest storage.'}
                </p>

                <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20">
                  <button
                    type="button"
                    onClick={() => setSavedCollection('bookmarks')}
                    className={`min-h-[38px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      savedCollection === 'bookmarks'
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                        : 'text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5 shrink-0" />
                    <span>Bookmarks ({bookmarks.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSavedCollection('favorites');
                      if (bookmarkFilter === 'ai_answer') setBookmarkFilter('all');
                    }}
                    className={`min-h-[38px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      savedCollection === 'favorites'
                        ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-sm'
                        : 'text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5 shrink-0" />
                    <span>Favorites ({favorites.length})</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-[#5C7896] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={savedSearch}
                    onChange={(e) => setSavedSearch(e.target.value)}
                    placeholder={`Search saved ${savedCollection} in English, বাংলা, العربية, or reference...`}
                    aria-label="Search saved library"
                    className="w-full min-h-[44px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
                  />
                  {savedSearch && (
                    <button
                      type="button"
                      onClick={() => setSavedSearch('')}
                      aria-label="Clear saved search"
                      className="absolute ltr:right-1.5 rtl:left-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5C7896] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'ayah', label: 'Quran' },
                      { id: 'dua', label: 'Dua' },
                      { id: 'hadith', label: 'Hadith' },
                      ...(savedCollection === 'bookmarks'
                        ? [{ id: 'ai_answer' as const, label: 'AI Answers' }]
                        : []),
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBookmarkFilter(tab.id)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                        bookmarkFilter === tab.id
                          ? 'noor-btn-3d text-white'
                          : 'bg-sky-100/80 dark:bg-[#09152B] text-[#496584] dark:text-[#98B4D4]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {shareNote && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {shareNote}
                </p>
              )}

              {filteredSavedItems.length === 0 ? (
                <EmptyState
                  title={`No ${savedCollection} matched`}
                  description={
                    savedSearch
                      ? 'Try clearing your search filter or switching tabs.'
                      : 'Save Duas, Hadiths, Quran Ayahs, or QALB AI answers to keep them organized here.'
                  }
                  action={
                    <button
                      type="button"
                      onClick={() => openSurah(readingProgress.surahNumber)}
                      className="noor-btn-3d inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Open Quran</span>
                    </button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredSavedItems.map((item) => (
                    <SurfaceCard
                      key={item.id}
                      accent={savedCollection === 'bookmarks' ? 'amber' : 'orange'}
                      className="p-4 sm:p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                              {savedCollection === 'bookmarks' ? (
                                <Bookmark className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                              ) : (
                                <Heart className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                              )}
                              <span className="truncate">{item.subtitle}</span>
                            </p>
                            <h4 className="mt-1 text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                              {item.title}
                            </h4>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove from ${savedCollection}`}
                            onClick={() => {
                              if (savedCollection === 'bookmarks') {
                                void toggleBookmark(item as (typeof bookmarks)[number]);
                              } else {
                                void toggleFavorite(item as (typeof favorites)[number]);
                              }
                            }}
                            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5C7896] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {item.arabic && (
                          <p
                            dir="rtl"
                            className="font-arabic text-xl text-right text-[#0C1E38] dark:text-[#F0F7FF]"
                          >
                            {item.arabic}
                          </p>
                        )}

                        {item.translation && (
                          <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4] whitespace-pre-line line-clamp-4">
                            {item.translation}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-sky-200/60 dark:border-sky-400/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4] truncate max-w-full">
                          {item.reference ?? ''}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopySaved(item)}
                            aria-label={`Copy ${item.title}`}
                            className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#496584] dark:text-[#98B4D4] hover:bg-sky-500/10 dark:hover:bg-sky-400/15 cursor-pointer"
                          >
                            {copiedId === item.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleShareSaved(item)}
                            aria-label={`Share ${item.title}`}
                            className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#496584] dark:text-[#98B4D4] hover:bg-sky-500/10 dark:hover:bg-sky-400/15 cursor-pointer"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                            <span>Share</span>
                          </button>
                        </div>
                      </div>
                    </SurfaceCard>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ABOUT / PRIVACY / TERMS / HELP */}
          {(subView === 'about' ||
            subView === 'privacy' ||
            subView === 'terms' ||
            subView === 'help') && (
            <QalbInfoSubpage
              kind={subView}
              onOpenWhatsNew={openWhatsNewCenter}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto pb-12">
      <div className="rounded-[28px] bg-[#FDFBF7]/96 dark:bg-[#08152C]/92 border border-[#E5E9F0] dark:border-sky-400/18 p-4 sm:p-6 shadow-[0_14px_38px_-24px_rgba(9,43,103,0.16)] space-y-6">
        {/* A. Clean Minimal Profile Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-emerald-900/10 dark:border-emerald-300/14">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <UserAvatar
                size="lg"
                src={profileAvatarUrl}
                name={profileDisplayName}
                showInitials={hasCustomProfileName}
                className="ring-1 ring-emerald-900/10 dark:ring-emerald-300/20"
              />
              <button
                type="button"
                data-testid="profile-avatar-edit-btn"
                onClick={openEditProfileScreen}
                aria-label="Edit profile picture"
                title="Change profile picture"
                className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-[#FCFBF7] dark:bg-[#0D2129] border border-emerald-900/20 dark:border-emerald-300/30 text-emerald-900 dark:text-emerald-200 shadow-sm flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-wide text-emerald-800/80 dark:text-emerald-300/85">
                {appConfig.branding.appName} (قلب) ·{' '}
                {authUser
                  ? `${t.status.signedIn} (${authUser.authProvider === 'google' ? 'Google' : 'Email'})`
                  : t.status.guestMode}
                {isStandalone ? ` · ${t.profile.installedBadge}` : ''}
              </p>
              <h1
                data-testid="profile-display-name"
                className="font-display text-xl sm:text-2xl font-bold text-emerald-950 dark:text-[#ECF6F4] truncate"
              >
                {profileDisplayName}
              </h1>
              <p className="text-xs text-[#526D6B] dark:text-[#8FB0AC] truncate mt-0.5">
                {authUser ? authUser.email : 'Local Sanctuary · Offline Ready'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="profile-edit-btn"
              onClick={openEditProfileScreen}
              className="min-h-[40px] px-3.5 rounded-xl bg-white hover:bg-emerald-50/60 dark:bg-[#0D2129] dark:hover:bg-[#132E36] border border-emerald-900/15 dark:border-emerald-300/20 text-emerald-950 dark:text-[#ECF6F4] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Profile</span>
            </button>

            <button
              type="button"
              data-testid="profile-open-settings-btn"
              onClick={() => setActiveTab('settings')}
              className="min-h-[40px] px-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{t.nav.settings}</span>
            </button>
          </div>
        </header>

        {profileSavedNotice && (
          <div
            role="status"
            data-testid="profile-saved-notice"
            className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>{profileSavedNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setProfileSavedNotice(null)}
              aria-label="Dismiss profile saved notice"
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Pending Guest -> Account Merge Confirmation (only when active) */}
        {pendingMergeSummary && authUser && (
          <div className="rounded-2xl border border-sky-400/45 bg-sky-500/10 p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#0C1E38] dark:text-sky-100">
              {t.profile.mergeTitle}
            </h3>
            <p className="text-xs leading-relaxed text-[#35506E] dark:text-sky-100/80">
              {t.profile.mergeBody}
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] font-mono-num text-sky-800 dark:text-sky-200">
              <span>Bookmarks: {pendingMergeSummary.guestBookmarksCount}</span>
              <span>· Favorites: {pendingMergeSummary.guestFavoritesCount}</span>
              <span>· Salah Days: {pendingMergeSummary.guestPrayerDaysCount}</span>
              <span>· Dhikr: {pendingMergeSummary.guestTasbihLifetime}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void confirmGuestMerge('latest')}
                className="noor-btn-3d min-h-[40px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
              >
                {t.profile.mergeConfirmBtn}
              </button>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void dismissGuestMergeAndUseCloud()}
                className="min-h-[40px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-medium text-[#496584] dark:text-[#98B4D4] cursor-pointer"
              >
                {t.profile.mergeSkipBtn}
              </button>
            </div>
          </div>
        )}

        {/* Compact 4-Metric Journey Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {isToolEnabled('prayer-times') && (
            <button
              type="button"
              onClick={() => openTool('prayer-times')}
              className="rounded-2xl bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border border-[#E5E9F0] dark:border-sky-400/18 p-3.5 text-start transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C728A] dark:text-[#8FB0D4]">
                <span>Salah Today</span>
                <Sun className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" />
              </div>
              <p className="mt-1 font-mono-num text-xl font-bold text-[#092B67] dark:text-[#F0F7FF]">
                {todayPrayersDone} / 5
              </p>
            </button>
          )}

          {isFeatureEnabled('quran') && (
            <button
              type="button"
              onClick={() => openSurah(readingProgress.surahNumber)}
              className="rounded-2xl bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border border-[#E5E9F0] dark:border-sky-400/18 p-3.5 text-start transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C728A] dark:text-[#8FB0D4]">
                <span>Last Surah</span>
                <BookOpen className="h-3.5 w-3.5 text-[#0D9488] dark:text-emerald-300" />
              </div>
              <p className="mt-1 text-sm font-bold text-[#092B67] dark:text-[#F0F7FF] truncate">
                {readingProgress.surahNameEnglish} · {readingProgress.ayahNumber}
              </p>
            </button>
          )}

          {isToolEnabled('tasbih') && (
            <button
              type="button"
              onClick={() => openTool('tasbih')}
              className="rounded-2xl bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border border-[#E5E9F0] dark:border-sky-400/18 p-3.5 text-start transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C728A] dark:text-[#8FB0D4]">
                <span>{t.profile.lifetimeTasbih}</span>
                <Sparkles className="h-3.5 w-3.5 text-[#B7791F] dark:text-amber-300" />
              </div>
              <p className="mt-1 font-mono-num text-xl font-bold text-[#092B67] dark:text-[#F0F7FF]">
                {totalTasbihLifetime.toLocaleString()}
              </p>
            </button>
          )}

          {isFeatureEnabled('learning') && isToolEnabled('quiz') && (
            <button
              type="button"
              onClick={() => openTool('quiz')}
              className="rounded-2xl bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border border-[#E5E9F0] dark:border-sky-400/18 p-3.5 text-start transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C728A] dark:text-[#8FB0D4]">
                <span>Learning</span>
                <Award className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
              </div>
              <p className="mt-1 font-mono-num text-xl font-bold text-[#092B67] dark:text-[#F0F7FF]">
                {learningProgress.completedTopicIds.length}/27
              </p>
            </button>
          )}
        </div>

        {/* B. Account Section */}
        <MenuCategoryGroup
          title={lang === 'bn' ? 'অ্যাকাউন্ট' : lang === 'ar' ? 'الحساب' : 'Account'}
        >
          {authUser?.isAdmin && (
            <MenuListRow
              testId="profile-row-control-panel"
              icon={<SlidersHorizontal className="h-[18px] w-[18px] text-teal-600 dark:text-teal-300" />}
              label="Control Panel"
              valueHint="Admin Configuration"
              onClick={openAdminControlPanel}
            />
          )}
          <MenuListRow
            testId="profile-row-personal-info"
            icon={<User className="h-[18px] w-[18px]" />}
            label="Edit Profile & Personal Info"
            valueHint={profileDisplayName}
            onClick={openEditProfileScreen}
          />
          <MenuListRow
            testId="profile-row-edit-profile"
            icon={<KeyRound className="h-[18px] w-[18px]" />}
            label="Account & Cloud Sync"
            valueHint={
              authUser
                ? authUser.hasPassword
                  ? 'Password & Sync'
                  : 'Set Password'
                : 'Sign In / Register'
            }
            onClick={() => setSubView('account')}
          />
          <MenuListRow
            testId="profile-row-account-preferences"
            icon={<Settings className="h-[18px] w-[18px]" />}
            label="Account Preferences"
            valueHint={`${preferences.appTheme === 'premium-3d' ? `${appConfig.branding.appName} Premium 3D` : `Classic ${appConfig.branding.appName}`} · ${preferences.language.toUpperCase()}`}
            onClick={() => setActiveTab('settings')}
          />
          {isFeatureEnabled('offline-sync') && (
            <MenuListRow
              testId="profile-row-backup"
              icon={<Cloud className="h-[18px] w-[18px]" />}
              label="Backup & Restore"
              valueHint={
                authUser
                  ? isOnline
                    ? 'Cloud Synced'
                    : 'Offline'
                  : `${offlineSurahCount} Surahs Saved`
              }
              onClick={() => setSubView('backup')}
            />
          )}
        </MenuCategoryGroup>

        {/* C. Personal Islamic Journey */}
        <MenuCategoryGroup
          title={
            lang === 'bn'
              ? 'ব্যক্তিগত ইবাদত ও অগ্রগতি'
              : lang === 'ar'
                ? 'رحلتي الإسلامية'
                : 'Personal Islamic Journey'
          }
        >
          {isFeatureEnabled('quran') && (
            <MenuListRow
              testId="profile-row-quran-progress"
              icon={<BookOpen className="h-[18px] w-[18px]" />}
              label="Quran Reading Progress"
              valueHint={`${readingProgress.surahNameEnglish} · ${readingProgress.ayahNumber}`}
              onClick={() => openSurah(readingProgress.surahNumber)}
            />
          )}
          {isFeatureEnabled('learning') && isToolEnabled('quiz') && (
            <MenuListRow
              testId="profile-row-learning-progress"
              icon={<Award className="h-[18px] w-[18px]" />}
              label="Learning Progress"
              valueHint={`${learningProgress.completedTopicIds.length}/27 Topics · ${quizAttempts.length} Quizzes`}
              onClick={() => openTool('quiz')}
            />
          )}
          {isToolEnabled('tasbih') && (
            <MenuListRow
              testId="profile-row-tasbih-progress"
              icon={<Sparkles className="h-[18px] w-[18px]" />}
              label="Tasbih Progress"
              valueHint={`${totalTasbihLifetime.toLocaleString()} Counts`}
              onClick={() => openTool('tasbih')}
            />
          )}
          <MenuListRow
            testId="profile-row-saved-items"
            icon={<Bookmark className="h-[18px] w-[18px]" />}
            label="Saved Items & Bookmarks"
            valueHint={`${bookmarks.length} Bookmarks · ${favorites.length} Favorites`}
            onClick={() => setSubView('saved')}
          />
        </MenuCategoryGroup>

        {/* D. Other */}
        <MenuCategoryGroup
          title={lang === 'bn' ? 'অন্যান্য' : lang === 'ar' ? 'أخرى' : 'Other'}
        >
          {!isNativeApp && (
            <MenuListRow
              testId="profile-row-install"
              icon={<Smartphone className="h-[18px] w-[18px]" />}
              label={t.profile.installTitle}
              valueHint={isStandalone ? t.profile.installedBadge : 'PWA Ready'}
              onClick={() => setSubView('install')}
            />
          )}
          <MenuListRow
            testId="profile-open-whats-new-btn"
            icon={<Bell className="h-[18px] w-[18px]" />}
            label={`What's New in ${appConfig.branding.appName}`}
            valueHint={`v${CURRENT_APP_VERSION}`}
            badgeCount={unreadAnnouncementsCount}
            onClick={openWhatsNewCenter}
          />
          <MenuListRow
            testId="profile-row-about"
            icon={<Info className="h-[18px] w-[18px]" />}
            label={`About ${appConfig.branding.appName}`}
            valueHint={`v${CURRENT_APP_VERSION}`}
            onClick={() => setSubView('about')}
          />
          <MenuListRow
            testId="profile-row-privacy"
            icon={<ShieldCheck className="h-[18px] w-[18px]" />}
            label="Privacy Policy"
            onClick={() => setSubView('privacy')}
          />
          <MenuListRow
            testId="profile-row-terms"
            icon={<FileText className="h-[18px] w-[18px]" />}
            label="Terms & Conditions"
            onClick={() => setSubView('terms')}
          />
          <MenuListRow
            testId="profile-row-help"
            icon={<HelpCircle className="h-[18px] w-[18px]" />}
            label="Help & Support"
            onClick={() => setSubView('help')}
          />
        </MenuCategoryGroup>
      </div>
    </div>
  );
}
