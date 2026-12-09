import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  LogIn,
  UserPlus,
  Phone,
  User,
  Mail,
  Lock,
  Users,
  Eye,
  EyeOff,
  ArrowLeft,
  Sun,
  Moon,
  Book,
  Shield,
  X,
  Check,
  ShieldCheck,
  Wallet,
  Zap,
  AtSign,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { BrandLogo } from '../components/BrandLogo';
import { BkashLogo, NagadLogo, RechargeLogo } from '../components/PaymentMethodLogos';
import fpPromise from '@fingerprintjs/fingerprintjs';

export function AuthPage({ defaultIsLogin = true }: { defaultIsLogin?: boolean }) {
  const navigate = useNavigate();
  const { user, isAdmin, loading: authLoading, systemConfig } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [isLogin, setIsLogin] = useState(defaultIsLogin);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refCode, setRefCode] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      localStorage.setItem('referralCode', ref);
      setRefCode(ref);
      setIsLogin(false);
    } else {
      setIsLogin(defaultIsLogin);
      const storedRef = localStorage.getItem('referralCode');
      if (storedRef) setRefCode(storedRef);
    }
  }, [defaultIsLogin]);

  useEffect(() => {
    if (user && !authLoading) {
      if (isAdmin) {
        navigate('/admin', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [user, isAdmin, authLoading, navigate]);

  if (authLoading || systemConfig === null) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#EFF4FC] dark:bg-[#040C24] transition-colors">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-[#0B3D9E] dark:border-[#F97316] mb-4" />
        <p className="text-slate-600 dark:text-slate-300 font-bold uppercase tracking-widest text-[1.3rem]">
          Loading AH Task Pay...
        </p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const actualEmail = email.trim();
      const formEl = e.target as HTMLFormElement;
      const formData = new FormData(formEl);
      const referredBy = (formData.get('referred_by') as string) || '';

      let ipAddress = '';
      try {
        const ipCheckRes = await fetch('/api/security/ip-check');
        const ipCheckData = await ipCheckRes.json();
        ipAddress = ipCheckData.ip || '';
      } catch (err) {
        console.warn('Could not check IP status', err);
      }

      let visitorId = '';
      try {
        const fp = await fpPromise.load();
        const result = await fp.get();
        visitorId = result.visitorId;
      } catch (err) {
        console.warn('Could not capture device fingerprint', err);
      }

      if (isLogin) {
        if (!actualEmail.includes('@')) {
          throw new Error('Please enter a valid email address.');
        }

        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: actualEmail,
          password,
        });

        if (signInError) throw signInError;

        if (signInData?.session?.access_token) {
          fetch('/api/security/record-ip', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${signInData.session.access_token}`,
            },
            body: JSON.stringify({
              event: 'login',
              ip: ipAddress || undefined,
              fingerprint: visitorId || undefined,
            }),
          }).catch(() => {});
        }
      } else {
        if (actualEmail.length < 5 || !actualEmail.includes('@') || !actualEmail.includes('.')) {
          throw new Error('Please enter a valid email address');
        }

        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters');
        }

        if (!name.trim() || !phone.trim() || !username.trim()) {
          throw new Error('All fields are required');
        }

        if (!acceptedTerms) {
          throw new Error(
            'অ্যাকাউন্ট খুলতে অবশ্যই Terms & Conditions এবং Privacy Policy-তে টিক মার্ক দিয়ে সম্মতি দিতে হবে।',
          );
        }

        const cleanName = name.trim();
        const cleanPhone = phone.trim();
        const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: actualEmail,
          password,
          options: {
            data: {
              full_name: cleanName,
              phone: cleanPhone,
              username: cleanUsername,
              avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${cleanUsername}`,
              ip_address: ipAddress,
              device_fingerprint: visitorId,
            },
          },
        });

        if (signUpError) {
          if (signUpError.message.includes('already registered') || signUpError.status === 422) {
            throw new Error('This email is already registered. Please login instead.');
          }
          throw signUpError;
        }

        if (data.user) {
          const { error: profileError } = await supabase.from('profiles').upsert(
            {
              id: data.user.id,
              displayName: cleanName,
              username: cleanUsername,
              phone: cleanPhone,
              email: actualEmail,
              photoURL: `https://api.dicebear.com/7.x/avataaars/svg?seed=${cleanUsername}`,
              last_ip_address: ipAddress || null,
              device_fingerprint: visitorId || null,
              account_status: 'active',
              earningBalance: 0,
              depositBalance: 0,
              pendingEarningBalance: 0,
              pendingDepositBalance: 0,
              role: 'worker',
              createdAt: new Date().toISOString(),
            },
            { onConflict: 'id' },
          );

          if (profileError) {
            console.error('Profile creation error:', profileError);
          }

          if (referredBy) {
            try {
              await fetch('/api/referral/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ referrerCode: referredBy, newUserId: data.user.id }),
              });
            } catch (err) {
              console.error('Referral reg error', err);
            }
          }

          import('../lib/telegram').then(({ notifyTelegramEvent }) => {
            notifyTelegramEvent('registration', {
              userId: data.user!.id,
              user: cleanName,
              username: cleanUsername,
              ip: ipAddress || undefined,
              fingerprint: visitorId || undefined,
              referredBy: referredBy || undefined,
            });
          });
        }
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during authentication');
      setLoading(false);
    }
  };

  const switchMode = (nextIsLogin: boolean) => {
    setIsLogin(nextIsLogin);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#EFF4FC] dark:bg-[#040C24] text-[#071845] dark:text-slate-100 transition-colors flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#041645] via-[#07266E] to-[#0B3D9E] text-white border-b border-white/10 shadow-md">
        <div className="max-w-[100rem] mx-auto px-[1.6rem] sm:px-[2.4rem] h-[6.2rem] flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-blue-100 hover:text-white transition-colors font-bold text-[1.2rem] uppercase tracking-wider bg-white/10 hover:bg-white/20 px-[1.4rem] py-[0.8rem] rounded-xl border border-white/15 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-[1.6rem] h-[1.6rem] shrink-0" />
            <span className="hidden sm:inline">Home</span>
          </Link>

          <Link to="/" className="shrink-0">
            <BrandLogo size="sm" />
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            className="p-[0.9rem] bg-white/10 hover:bg-white/20 rounded-xl text-white border border-white/15 transition-colors cursor-pointer shrink-0"
          >
            {theme === 'light' ? (
              <Moon className="w-[1.8rem] h-[1.8rem] text-blue-100" />
            ) : (
              <Sun className="w-[1.8rem] h-[1.8rem] text-[#FB923C]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Responsive Stage */}
      <main className="flex-1 flex items-center justify-center px-[1.6rem] py-[2.4rem] sm:px-[2.8rem] sm:py-[3.6rem]">
        <div className="w-full max-w-[98rem] grid grid-cols-1 lg:grid-cols-12 gap-[2.4rem] lg:gap-[3.2rem] items-stretch">
          {/* Desktop Brand Showcase Panel */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="hidden lg:flex lg:col-span-5 flex-col justify-between rounded-[2.4rem] bg-gradient-to-br from-[#041645] via-[#07266E] to-[#0B3D9E] text-white p-[3.2rem] border border-blue-400/20 shadow-xl shadow-blue-950/20 relative overflow-hidden"
          >
            <div
              className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#F97316]/15 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-blue-400/15 blur-3xl"
              aria-hidden="true"
            />

            <div className="relative space-y-[2.4rem]">
              <div>
                <p className="text-[1.15rem] font-bold uppercase tracking-[0.22em] text-[#FB923C] mb-[0.8rem]">
                  AH TASK PAY PLATFORM
                </p>
                <h2 className="font-display text-[3.1rem] font-extrabold leading-[1.18] tracking-tight text-white">
                  {systemConfig?.loginTitle ||
                    (isLogin ? 'Work Smart. Earn in Taka.' : 'Start Earning in Minutes.')}
                </h2>
                <p className="mt-[1.2rem] text-[1.45rem] text-blue-100/85 leading-relaxed font-medium">
                  প্রতিদিন সহজ অনলাইন মাইক্রোজব সম্পন্ন করে আয় করুন অথবা আপনার ব্যবসা ও কন্টেন্টের জন্য রিয়েল ইউজার ক্যাম্পেইন চালু করুন।
                </p>
              </div>

              <div className="space-y-[1.8rem] pt-[2rem] border-t border-white/15">
                <div className="flex items-start gap-[1.4rem]">
                  <div className="w-[4rem] h-[4rem] rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 text-[#FB923C]">
                    <Zap className="w-[2rem] h-[2rem]" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-[1.5rem] text-white">
                      Verified Micro-Tasks
                    </h3>
                    <p className="text-[1.3rem] text-blue-100/80 leading-relaxed mt-[0.2rem]">
                      ইউটিউব, ফেসবুক, অ্যাপ ও ওয়েবসাইট ভিজিটের সহজ কাজ করে সরাসরি ব্যালেন্স পান।
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-[1.4rem]">
                  <div className="w-[4rem] h-[4rem] rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 text-emerald-300">
                    <Wallet className="w-[2rem] h-[2rem]" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-[1.5rem] text-white">
                      Instant Local Payouts
                    </h3>
                    <p className="text-[1.3rem] text-blue-100/80 leading-relaxed mt-[0.2rem]">
                      বিকাশ, নগদ ও মোবাইল রিচার্জের মাধ্যমে দ্রুত ও নিরাপদ পেমেন্ট উইথড্র।
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-[1.4rem]">
                  <div className="w-[4rem] h-[4rem] rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 text-sky-300">
                    <ShieldCheck className="w-[2rem] h-[2rem]" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-[1.5rem] text-white">
                      Protected Account &amp; Trust Rating
                    </h3>
                    <p className="text-[1.3rem] text-blue-100/80 leading-relaxed mt-[0.2rem]">
                      সুরক্ষিত অ্যাকাউন্ট ভেরিফিকেশন এবং স্বচ্ছ ওয়ার্কার রেটিং সিস্টেম।
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative pt-[2rem] mt-[2.4rem] border-t border-white/15">
              <p className="text-[1.15rem] font-bold uppercase tracking-widest text-blue-200/75 mb-[1rem]">
                Supported Payment Channels
              </p>
              <div className="flex items-center gap-[1rem]">
                <div className="bg-white rounded-xl px-[1.2rem] py-[0.6rem] shadow-sm flex items-center justify-center">
                  <BkashLogo className="h-[2rem] w-auto" />
                </div>
                <div className="bg-white rounded-xl px-[1.2rem] py-[0.6rem] shadow-sm flex items-center justify-center">
                  <NagadLogo className="h-[2rem] w-auto" />
                </div>
                <div className="bg-white rounded-xl px-[1.2rem] py-[0.6rem] shadow-sm flex items-center justify-center">
                  <RechargeLogo className="h-[2rem] w-auto" />
                </div>
              </div>
            </div>
          </motion.section>

          {/* Auth Card Column */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:col-span-7 flex items-center justify-center"
          >
            <div className="w-full max-w-[50rem] bg-white dark:bg-[#0A1638] p-[2.4rem] sm:p-[3.2rem] rounded-[2.4rem] border border-[#D7E3F7] dark:border-[#1C3882]/65 shadow-xl shadow-blue-950/[0.06] dark:shadow-black/30 space-y-[2rem] transition-colors">
              {/* Card Header */}
              <div className="text-center space-y-[0.8rem]">
                <div className="flex justify-center lg:hidden mb-[0.8rem]">
                  <BrandLogo size="md" />
                </div>
                <h1 className="text-[2.4rem] sm:text-[2.8rem] font-extrabold text-[#071845] dark:text-white font-display tracking-tight leading-tight">
                  {isLogin ? 'Welcome Back' : 'Create Your Account'}
                </h1>
                <p className="text-[1.35rem] font-medium text-slate-500 dark:text-blue-200/75">
                  {isLogin
                    ? 'Sign in to access verified tasks & instant payouts'
                    : 'Join AH Task Pay free and start earning in Taka (৳)'}
                </p>
              </div>

              {/* Segmented Mode Switcher */}
              <div className="grid grid-cols-2 bg-[#EFF4FC] dark:bg-[#050F2B] p-[0.5rem] rounded-2xl border border-[#DCE7FA] dark:border-[#1C3882]/55">
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  className={`py-[1rem] px-[1.6rem] rounded-xl font-bold uppercase tracking-wider text-[1.25rem] transition-all cursor-pointer whitespace-nowrap ${
                    isLogin
                      ? 'bg-[#07266E] text-white shadow-sm'
                      : 'text-slate-600 dark:text-blue-200/70 hover:text-[#071845] dark:hover:text-white'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => switchMode(false)}
                  className={`py-[1rem] px-[1.6rem] rounded-xl font-bold uppercase tracking-wider text-[1.25rem] transition-all cursor-pointer whitespace-nowrap ${
                    !isLogin
                      ? 'bg-[#07266E] text-white shadow-sm'
                      : 'text-slate-600 dark:text-blue-200/70 hover:text-[#071845] dark:hover:text-white'
                  }`}
                >
                  Register
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-[1.4rem] bg-red-50 dark:bg-red-950/45 text-red-700 dark:text-red-300 text-[1.35rem] rounded-2xl border border-red-200 dark:border-red-900/60 font-semibold flex items-start gap-[1rem]"
                >
                  <AlertCircle className="w-[1.8rem] h-[1.8rem] shrink-0 mt-[0.2rem] text-red-500 dark:text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {/* Email / Password Form */}
              <form onSubmit={handleSubmit} className="space-y-[1.4rem]">
                {!isLogin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[1.4rem]">
                    <div>
                      <label className="block text-[1.15rem] font-bold uppercase tracking-wider text-slate-600 dark:text-blue-200/75 mb-[0.6rem] ml-1">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="absolute left-[1.4rem] top-1/2 -translate-y-1/2 w-[1.8rem] h-[1.8rem] text-slate-400 dark:text-blue-300/55" />
                        <input
                          type="text"
                          autoComplete="name"
                          placeholder="Your Full Name"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full pl-[4.2rem] pr-[1.4rem] py-[1.25rem] bg-[#F4F7FE] dark:bg-[#050F2B] border border-[#CEDDF6] dark:border-[#1E3B8A]/65 rounded-xl focus:ring-3 focus:ring-[#0B3D9E]/15 focus:border-[#0B3D9E] dark:focus:border-blue-400 focus:bg-white dark:focus:bg-[#07153B] text-[#071845] dark:text-white outline-none transition-all text-[1.4rem] font-semibold placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[1.15rem] font-bold uppercase tracking-wider text-slate-600 dark:text-blue-200/75 mb-[0.6rem] ml-1">
                        Mobile Number
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-[1.4rem] top-1/2 -translate-y-1/2 w-[1.8rem] h-[1.8rem] text-slate-400 dark:text-blue-300/55" />
                        <input
                          type="tel"
                          autoComplete="tel"
                          placeholder="01XXXXXXXXX"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full pl-[4.2rem] pr-[1.4rem] py-[1.25rem] bg-[#F4F7FE] dark:bg-[#050F2B] border border-[#CEDDF6] dark:border-[#1E3B8A]/65 rounded-xl focus:ring-3 focus:ring-[#0B3D9E]/15 focus:border-[#0B3D9E] dark:focus:border-blue-400 focus:bg-white dark:focus:bg-[#07153B] text-[#071845] dark:text-white outline-none transition-all text-[1.4rem] font-semibold tabular-nums placeholder:text-slate-400"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {!isLogin && (
                  <div>
                    <label className="block text-[1.15rem] font-bold uppercase tracking-wider text-slate-600 dark:text-blue-200/75 mb-[0.6rem] ml-1">
                      Username
                    </label>
                    <div className="relative">
                      <AtSign className="absolute left-[1.4rem] top-1/2 -translate-y-1/2 w-[1.8rem] h-[1.8rem] text-slate-400 dark:text-blue-300/55" />
                      <input
                        type="text"
                        autoComplete="username"
                        placeholder="lowercase_username"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full pl-[4.2rem] pr-[1.4rem] py-[1.25rem] bg-[#F4F7FE] dark:bg-[#050F2B] border border-[#CEDDF6] dark:border-[#1E3B8A]/65 rounded-xl focus:ring-3 focus:ring-[#0B3D9E]/15 focus:border-[#0B3D9E] dark:focus:border-blue-400 focus:bg-white dark:focus:bg-[#07153B] text-[#071845] dark:text-white outline-none transition-all text-[1.4rem] font-semibold placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[1.15rem] font-bold uppercase tracking-wider text-slate-600 dark:text-blue-200/75 mb-[0.6rem] ml-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-[1.4rem] top-1/2 -translate-y-1/2 w-[1.8rem] h-[1.8rem] text-slate-400 dark:text-blue-300/55" />
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-[4.2rem] pr-[1.4rem] py-[1.25rem] bg-[#F4F7FE] dark:bg-[#050F2B] border border-[#CEDDF6] dark:border-[#1E3B8A]/65 rounded-xl focus:ring-3 focus:ring-[#0B3D9E]/15 focus:border-[#0B3D9E] dark:focus:border-blue-400 focus:bg-white dark:focus:bg-[#07153B] text-[#071845] dark:text-white outline-none transition-all text-[1.4rem] font-semibold placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-[0.6rem] px-1">
                    <label className="block text-[1.15rem] font-bold uppercase tracking-wider text-slate-600 dark:text-blue-200/75">
                      Password
                    </label>
                    {isLogin && (
                      <Link
                        to="/forgot-password"
                        className="text-[1.25rem] text-[#0B3D9E] dark:text-[#FB923C] font-bold hover:underline"
                      >
                        Forgot Password?
                      </Link>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-[1.4rem] top-1/2 -translate-y-1/2 w-[1.8rem] h-[1.8rem] text-slate-400 dark:text-blue-300/55" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isLogin ? 'current-password' : 'new-password'}
                      placeholder={isLogin ? 'Enter your password' : 'Minimum 6 characters'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-[4.2rem] pr-[4.2rem] py-[1.25rem] bg-[#F4F7FE] dark:bg-[#050F2B] border border-[#CEDDF6] dark:border-[#1E3B8A]/65 rounded-xl focus:ring-3 focus:ring-[#0B3D9E]/15 focus:border-[#0B3D9E] dark:focus:border-blue-400 focus:bg-white dark:focus:bg-[#07153B] text-[#071845] dark:text-white outline-none transition-all text-[1.4rem] font-semibold placeholder:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-[1.4rem] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[1.8rem] h-[1.8rem]" />
                      ) : (
                        <Eye className="w-[1.8rem] h-[1.8rem]" />
                      )}
                    </button>
                  </div>
                </div>

                {!isLogin && (
                  <>
                    <div>
                      <label className="block text-[1.15rem] font-bold uppercase tracking-wider text-slate-600 dark:text-blue-200/75 mb-[0.6rem] ml-1">
                        Referral Code (Optional)
                      </label>
                      <div className="relative">
                        <Users className="absolute left-[1.4rem] top-1/2 -translate-y-1/2 w-[1.8rem] h-[1.8rem] text-slate-400 dark:text-blue-300/55" />
                        <input
                          type="text"
                          placeholder="Enter referrer username or code"
                          name="referred_by"
                          value={refCode}
                          onChange={(e) => setRefCode(e.target.value)}
                          className="w-full pl-[4.2rem] pr-[1.4rem] py-[1.25rem] bg-[#F4F7FE] dark:bg-[#050F2B] border border-[#CEDDF6] dark:border-[#1E3B8A]/65 rounded-xl focus:ring-3 focus:ring-[#0B3D9E]/15 focus:border-[#0B3D9E] dark:focus:border-blue-400 focus:bg-white dark:focus:bg-[#07153B] text-[#071845] dark:text-white outline-none transition-all text-[1.4rem] font-semibold placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div
                      className={`p-[1.3rem] rounded-xl border transition-colors ${
                        acceptedTerms
                          ? 'bg-blue-50/75 dark:bg-blue-950/35 border-[#0B3D9E]/45 dark:border-blue-600/60'
                          : 'bg-[#F4F7FE] dark:bg-[#050F2B] border-[#CEDDF6] dark:border-[#1E3B8A]/55'
                      }`}
                    >
                      <label htmlFor="accept-terms" className="flex items-start gap-[1rem] cursor-pointer select-none">
                        <input
                          id="accept-terms"
                          type="checkbox"
                          checked={acceptedTerms}
                          onChange={(e) => setAcceptedTerms(e.target.checked)}
                          required
                          className="mt-[0.2rem] w-[1.8rem] h-[1.8rem] rounded border-slate-300 dark:border-slate-600 text-[#0B3D9E] focus:ring-[#0B3D9E] accent-[#0B3D9E] dark:accent-[#F97316] shrink-0 cursor-pointer"
                        />
                        <span className="text-[1.25rem] font-semibold text-slate-600 dark:text-slate-300 leading-relaxed">
                          আমি{' '}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setLegalModal('terms');
                            }}
                            className="text-[#0B3D9E] dark:text-[#FB923C] font-bold underline underline-offset-2 hover:opacity-80 cursor-pointer"
                          >
                            Terms &amp; Conditions
                          </button>{' '}
                          এবং{' '}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setLegalModal('privacy');
                            }}
                            className="text-[#0B3D9E] dark:text-[#FB923C] font-bold underline underline-offset-2 hover:opacity-80 cursor-pointer"
                          >
                            Privacy Policy
                          </button>{' '}
                          পড়েছি ও সম্মতি দিচ্ছি।
                        </span>
                      </label>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-[1.35rem] px-[2rem] bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.99] text-white rounded-2xl font-extrabold text-[1.45rem] shadow-lg shadow-orange-500/25 transition-all duration-150 flex items-center justify-center gap-[0.8rem] disabled:opacity-50 uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  {loading ? (
                    <div className="w-[2rem] h-[2rem] border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      {isLogin ? (
                        <LogIn className="w-[1.8rem] h-[1.8rem] shrink-0" />
                      ) : (
                        <UserPlus className="w-[1.8rem] h-[1.8rem] shrink-0" />
                      )}
                      <span>{isLogin ? 'Login Now' : 'Create Account'}</span>
                    </>
                  )}
                </button>
              </form>

              {/* Mode toggle footer */}
              <div className="pt-[1.4rem] border-t border-slate-100 dark:border-[#1C3882]/45 text-center text-[1.3rem] font-medium text-slate-500 dark:text-blue-200/70">
                {isLogin ? (
                  <>
                    New to AH Task Pay?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode(false)}
                      className="text-[#0B3D9E] dark:text-[#FB923C] font-bold hover:underline cursor-pointer"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode(true)}
                      className="text-[#0B3D9E] dark:text-[#FB923C] font-bold hover:underline cursor-pointer"
                    >
                      Sign in instead
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.section>
        </div>
      </main>

      {/* Inline Terms & Conditions / Privacy Policy Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-[1.6rem] bg-slate-950/65 backdrop-blur-sm"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="bg-white dark:bg-[#0A1638] border border-slate-200 dark:border-[#1C3882]/70 rounded-[2.2rem] w-full max-w-[64rem] max-h-[85vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#041645] via-[#07266E] to-[#0B3D9E] px-[2.4rem] py-[1.6rem] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-[1rem]">
                {legalModal === 'terms' ? (
                  <Book className="w-[2rem] h-[2rem] text-[#FB923C]" />
                ) : (
                  <Shield className="w-[2rem] h-[2rem] text-emerald-400" />
                )}
                <h2 className="font-display font-extrabold text-[1.8rem]">
                  {legalModal === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close legal modal"
                className="p-[0.8rem] bg-white/10 hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-[1.8rem] h-[1.8rem]" />
              </button>
            </div>

            <div className="flex border-b border-slate-200 dark:border-[#1C3882]/60 bg-slate-50 dark:bg-[#050F2B] px-[2.4rem] gap-[1.6rem] shrink-0">
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className={`py-[1.2rem] text-[1.25rem] font-black uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                  legalModal === 'terms'
                    ? 'border-[#0B3D9E] dark:border-[#F97316] text-[#0B3D9E] dark:text-[#FB923C]'
                    : 'border-transparent text-slate-500 dark:text-slate-400'
                }`}
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className={`py-[1.2rem] text-[1.25rem] font-black uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                  legalModal === 'privacy'
                    ? 'border-[#0B3D9E] dark:border-[#F97316] text-[#0B3D9E] dark:text-[#FB923C]'
                    : 'border-transparent text-slate-500 dark:text-slate-400'
                }`}
              >
                Privacy Policy
              </button>
            </div>

            <div className="p-[2.4rem] overflow-y-auto space-y-[1.4rem] text-[1.4rem] text-slate-600 dark:text-slate-300 leading-relaxed">
              {legalModal === 'terms' ? (
                <>
                  <div className="p-[1.6rem] rounded-2xl bg-slate-50 dark:bg-[#050F2B] border border-slate-200/70 dark:border-[#1C3882]/50">
                    <h3 className="font-bold text-[#07266E] dark:text-[#FB923C] mb-1">অ্যাকাউন্ট তৈরি</h3>
                    <p>
                      প্রতিটি ইউজারের জন্য কেবল একটি অ্যাকাউন্ট খোলার অনুমতি রয়েছে। একাধিক অ্যাকাউন্ট তৈরি করা, ভিপিএন (VPN) ব্যবহার করা বা ফেক তথ্য দিলে অ্যাকাউন্ট স্থায়ীভাবে ব্লক করা হবে।
                    </p>
                  </div>
                  <div className="p-[1.6rem] rounded-2xl bg-slate-50 dark:bg-[#050F2B] border border-slate-200/70 dark:border-[#1C3882]/50">
                    <h3 className="font-bold text-[#07266E] dark:text-[#FB923C] mb-1">কাজের সততা (Worker Rules)</h3>
                    <p>
                      ওয়ার্কারদের অবশ্যই বায়ারের দেওয়া নিয়ম অনুযায়ী সঠিক কাজ সম্পন্ন করতে হবে। কোনো প্রকার ভুয়ো বা এডিট করা স্ক্রিনশট (Fake Proof) জমা দিলে কোনো নোটিশ ছাড়াই আপনার অ্যাকাউন্টটি বাতিল এবং অর্জিত ব্যালেন্স বাজেয়াপ্ত করা হবে।
                    </p>
                  </div>
                  <div className="p-[1.6rem] rounded-2xl bg-slate-50 dark:bg-[#050F2B] border border-slate-200/70 dark:border-[#1C3882]/50">
                    <h3 className="font-bold text-[#07266E] dark:text-[#FB923C] mb-1">জব পোস্ট করার নিয়ম (Buyer Rules)</h3>
                    <p>
                      বায়াররা কোনো অবৈধ, জুয়া, পর্নোগ্রাফি বা প্রতারণামূলক কাজ পোস্ট করতে পারবেন না। পদের সংখ্যা (Slots) পূর্ণ হওয়া বা রিজেক্ট হওয়ার বিষয়টি সিস্টেমের নির্দিষ্ট নিয়ম অনুযায়ী স্বয়ংক্রিয়ভাবে পরিচালিত হবে।
                    </p>
                  </div>
                  <div className="p-[1.6rem] rounded-2xl bg-slate-50 dark:bg-[#050F2B] border border-slate-200/70 dark:border-[#1C3882]/50">
                    <h3 className="font-bold text-[#07266E] dark:text-[#FB923C] mb-1">তহবিল ও পেমেন্ট</h3>
                    <p>
                      সাইটের নিয়ম ভঙ্গ করলে বা কোনো জালিয়াতি প্রমাণিত হলে অ্যাডমিন যেকোনো অ্যাকাউন্টের পেমেন্ট আটকে রাখার বা অ্যাকাউন্ট বাতিল করার পূর্ণ অধিকার রাখে।
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-[1.6rem] rounded-2xl bg-slate-50 dark:bg-[#050F2B] border border-slate-200/70 dark:border-[#1C3882]/50">
                    <h3 className="font-bold text-emerald-700 dark:text-emerald-400 mb-1">তথ্য সংগ্রহ</h3>
                    <p>
                      আমাদের ওয়েবসাইটে রেজিস্ট্রেশন এবং কাজ করার সুবিধার্থে আমরা আপনার নাম, ইমেল এড্রেস, মোবাইল ব্যাংকিং নম্বর (বিকাশ/নগদ) এবং কাজের প্রমাণ হিসেবে জমা দেওয়া স্ক্রিনশট বা তথ্য সংগ্রহ করে থাকি।
                    </p>
                  </div>
                  <div className="p-[1.6rem] rounded-2xl bg-slate-50 dark:bg-[#050F2B] border border-slate-200/70 dark:border-[#1C3882]/50">
                    <h3 className="font-bold text-emerald-700 dark:text-emerald-400 mb-1">তথ্যের ব্যবহার</h3>
                    <p>
                      সংগৃহীত তথ্যগুলো শুধুমাত্র আপনার উইথড্র বা ডিপোজিট প্রসেস করতে, কাজের সত্যতা যাচাই করতে এবং আপনার অ্যাকাউন্টের নিরাপত্তা নিশ্চিত করার উদ্দেশ্যে ব্যবহার করা হয়।
                    </p>
                  </div>
                  <div className="p-[1.6rem] rounded-2xl bg-slate-50 dark:bg-[#050F2B] border border-slate-200/70 dark:border-[#1C3882]/50">
                    <h3 className="font-bold text-emerald-700 dark:text-emerald-400 mb-1">তথ্য সুরক্ষা</h3>
                    <p>
                      আমরা আপনার কোনো ব্যক্তিগত তথ্য বা পেমেন্ট ডিটেইলস কোনো তৃতীয় পক্ষের কাছে বিক্রি, লিক বা শেয়ার করি না। আপনার সমস্ত ডাটা আমাদের সার্ভারে সম্পূর্ণ সুরক্ষিত ও গোপনীয় রাখা হয়।
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="p-[1.6rem] bg-slate-50 dark:bg-[#050F2B] border-t border-slate-200 dark:border-[#1C3882]/60 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAcceptedTerms(true);
                  setLegalModal(null);
                }}
                className="px-[2rem] py-[1rem] bg-[#07266E] hover:bg-[#0B3D9E] text-white rounded-xl font-bold text-[1.25rem] uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Check className="w-[1.6rem] h-[1.6rem] text-[#FB923C]" />
                Agree &amp; Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
