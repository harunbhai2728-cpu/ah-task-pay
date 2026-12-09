import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Send, Image as ImageIcon, Link2, Calendar, AlertCircle, Wallet, CheckCircle2, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, cn } from '../lib/utils';
import { compressImage } from '../lib/imageCompress';
import { BlockedActionModal } from '../components/BlockedActionModal';

const AD_PRICING = [
  { days: 1, label: '১ দিন', enLabel: '1 Day', price: 50 },
  { days: 3, label: '৩ দিন', enLabel: '3 Days', price: 100 },
  { days: 5, label: '৫ দিন', enLabel: '5 Days', price: 150 },
  { days: 7, label: '৭ দিন', enLabel: '7 Days', price: 200 },
  { days: 30, label: '১ মাস', enLabel: '1 Month', price: 600 },
];

export function PostAd() {
  const { profile, user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const isTxBlockedByRating = !isAdmin && (profile?.reviewedCount ?? 0) > 0 && (profile?.rating ?? 100) < 30;
  const [actionPopup, setActionPopup] = useState<{
    title: string;
    message?: string;
    variant?: 'blocked' | 'warning';
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    image: '',
    link: '',
    durationDays: 1,
  });

  const [adPostRules, setAdPostRules] = useState('');
  const [rulesLoading, setRulesLoading] = useState(true);

  React.useEffect(() => {
    const fetchAdPostRules = async () => {
      try {
        const res = await fetch('/api/settings/ad-post-rules');
        if (res.ok) {
          const json = await res.json();
          if (json.setting_value) {
            setAdPostRules(json.setting_value);
          }
        }
      } catch (e) {
        console.error('Failed to fetch ad post rules:', e);
      } finally {
        setRulesLoading(false);
      }
    };
    fetchAdPostRules();
  }, []);

  const selectedPricing = AD_PRICING.find((p) => p.days === formData.durationDays) || AD_PRICING[0];
  const grandTotal = selectedPricing.price;
  const currentDeposit = Number(profile?.depositBalance) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !user) return;

    if (currentDeposit < grandTotal) {
      setActionPopup({
        title: 'Insufficient Balance',
        message: `আপনার পর্যাপ্ত ডিপোজিট ব্যালেন্স নেই। প্রয়োজন ${formatCurrency(grandTotal)}, আছে ${formatCurrency(currentDeposit)}।`,
        variant: 'warning',
      });
      return;
    }

    if (!formData.image) {
      setError('Please upload an image for the advertisement.');
      return;
    }

    if (isTxBlockedByRating) {
      setActionPopup({
        title: 'এড পোস্ট ব্লক করা হয়েছে',
        variant: 'blocked',
      });
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: userDoc, error: userErr } = await supabase.from('profiles').select('*').eq('id', user.id).single();

      if (!userDoc || userErr) throw new Error('User not found');

      const currentDepositBalance = Number(userDoc.depositBalance) || 0;
      if (currentDepositBalance < grandTotal) throw new Error('Insufficient deposit balance.');

      // Create Ad
      const { error: adErr } = await supabase.from('advertisements').insert([
        {
          userId: user.id,
          userSerial: profile.serialNumber || null,
          image: formData.image,
          link: formData.link,
          durationDays: formData.durationDays,
          price: grandTotal,
          status: 'pending',
          createdAt: new Date().toISOString(),
          expiresAt: null,
        },
      ]);
      if (adErr) throw adErr;

      // Deduct balance
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({
          depositBalance: currentDepositBalance - grandTotal,
        })
        .eq('id', user.id);
      if (updateErr) throw updateErr;

      // Record Transaction
      await supabase.from('transactions').insert([
        {
          userId: user.id,
          userSerial: profile.serialNumber || null,
          type: 'ad_purchase',
          amount: grandTotal,
          status: 'completed',
          createdAt: new Date().toISOString(),
        },
      ]);

      toast.success('Advertisement submitted! It will go live after admin approval.');
      navigate('/manage-ads');
    } catch (err: any) {
      console.error(err);
      const errMsg = String(err?.message || err || '');
      if (errMsg.includes('ব্লক করা হয়েছে')) {
        setActionPopup({
          title: 'এড পোস্ট ব্লক করা হয়েছে',
          variant: 'blocked',
        });
      } else if (errMsg.toLowerCase().includes('insufficient')) {
        setActionPopup({
          title: 'Insufficient Balance',
          message: errMsg,
          variant: 'warning',
        });
      } else {
        setError(errMsg || 'Failed to submit advertisement');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full space-y-6 lg:space-y-8 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-[#041645] via-[#07266E] to-[#0B3D9E] rounded-3xl lg:rounded-[2.4rem] p-6 sm:p-8 lg:px-10 lg:py-8 text-white shadow-xl shadow-blue-950/15 border border-blue-400/20 flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="relative z-10 flex items-center gap-4 lg:gap-5">
          <div className="bg-white/10 border border-white/15 p-3.5 lg:p-4 rounded-2xl text-[#FB923C] shrink-0">
            <ImageIcon className="w-7 h-7 lg:w-9 lg:h-9" />
          </div>
          <div>
            <h1 className="text-[2.2rem] sm:text-[2.8rem] lg:text-[3.2rem] font-black font-display uppercase tracking-tight leading-tight">
              Post Advertisement
            </h1>
            <p className="text-[1.35rem] lg:text-[1.5rem] text-blue-100/90 font-medium mt-0.5">
              Broadcast your product or service directly across user dashboards.
            </p>
          </div>
        </div>

        <div className="relative z-10 inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-white/10 border border-white/15 text-[1.4rem] lg:text-[1.5rem] font-bold text-blue-100 self-start sm:self-auto shrink-0">
          <Wallet className="w-5 h-5 text-[#FB923C]" />
          <span>Deposit Balance:</span>
          <span className="font-black text-[#FB923C] tabular-nums">{formatCurrency(currentDeposit)}</span>
        </div>
      </div>

      {/* Desktop 2-Column Layout */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Form Inputs */}
        <div className="lg:col-span-8 space-y-6">
          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 rounded-2xl flex items-center gap-3 border border-red-200 dark:border-red-900/50 transition-colors">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="font-bold text-[1.35rem]">{error}</p>
            </div>
          )}

          <div className="bg-white dark:bg-[#0A1638] p-6 sm:p-8 lg:p-10 rounded-3xl lg:rounded-[2.4rem] border border-[#D7E3F7] dark:border-[#1C3882]/55 shadow-sm shadow-blue-950/[0.04] space-y-7 transition-colors">
            {/* Banner Image Upload */}
            <div className="space-y-3">
              <label className="text-[1.3rem] font-black text-slate-600 dark:text-blue-200/80 uppercase tracking-wider flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#0B3D9E] dark:text-[#FB923C]" />
                Ad Banner Image
              </label>
              <div className="relative group rounded-3xl overflow-hidden bg-[#F2F6FE] dark:bg-[#050F2B] border-2 border-dashed border-[#CEDDF6] dark:border-[#1E3B8A]/65 hover:border-[#0B3D9E] dark:hover:border-blue-400 transition-colors">
                {formData.image ? (
                  <div className="relative">
                    <img src={formData.image} alt="Ad Preview" className="w-full h-64 lg:h-72 object-cover" />
                    <div className="absolute inset-0 bg-[#02081B]/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <p className="text-white font-black tracking-widest text-[1.4rem]">CLICK TO CHANGE IMAGE</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-60 lg:h-72 text-slate-500 dark:text-blue-200/60 cursor-pointer">
                    <ImageIcon className="w-14 h-14 mb-4 text-[#0B3D9E]/40 dark:text-blue-400/50 group-hover:text-[#0B3D9E] dark:group-hover:text-blue-300 transition-colors" />
                    <p className="font-black text-[1.55rem] tracking-wide text-[#071845] dark:text-white">
                      Upload ad banner
                    </p>
                    <p className="text-[1.3rem] mt-1.5 text-slate-500 dark:text-blue-200/60 text-center px-4">
                      Recommended horizontal banner size (e.g. 1200×600)
                    </p>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  onChange={async (e) => {
                    if (e.target.files && e.target.files[0]) {
                      try {
                        const compressed = await compressImage(e.target.files[0], 1080, 0.05);
                        setFormData((prev) => ({ ...prev, image: compressed }));
                        setError(null);
                      } catch (err: any) {
                        toast.error(err.message || 'Failed to process image');
                      }
                    } else {
                      setFormData((prev) => ({ ...prev, image: '' }));
                    }
                  }}
                />
              </div>
            </div>

            {/* Destination Link */}
            <div className="space-y-2.5">
              <label className="text-[1.3rem] font-black text-slate-600 dark:text-blue-200/80 uppercase tracking-wider flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#0B3D9E] dark:text-[#FB923C]" />
                Destination Link
              </label>
              <input
                type="url"
                required
                placeholder="https://example.com"
                className="w-full px-5 py-4 bg-[#F4F7FE] dark:bg-[#050F2B] border border-[#CEDDF6] dark:border-[#1E3B8A]/65 rounded-2xl text-[1.45rem] font-bold focus:ring-4 focus:ring-[#0B3D9E]/15 focus:border-[#0B3D9E] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#07153B] transition-all outline-none text-[#071845] dark:text-white placeholder:text-slate-400 dark:placeholder:text-blue-200/40"
                value={formData.link}
                onChange={(e) => setFormData({ ...formData, link: e.target.value })}
              />
              <p className="text-[1.25rem] text-slate-500 dark:text-blue-200/70 font-semibold ml-1">
                Users will be directed to this link when clicking your advertisement.
              </p>
            </div>

            {/* Duration & Pricing */}
            <div className="space-y-3">
              <label className="text-[1.3rem] font-black text-slate-600 dark:text-blue-200/80 uppercase tracking-wider flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0B3D9E] dark:text-[#FB923C]" />
                Duration &amp; Pricing Package
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {AD_PRICING.map((plan) => {
                  const selected = formData.durationDays === plan.days;
                  return (
                    <button
                      type="button"
                      key={plan.days}
                      onClick={() => setFormData({ ...formData, durationDays: plan.days })}
                      className={cn(
                        'p-4 lg:p-5 rounded-2xl text-left transition-all border-2 cursor-pointer flex flex-col justify-between',
                        selected
                          ? 'bg-[#EFF4FC] dark:bg-[#102255] border-[#0B3D9E] dark:border-[#FB923C] shadow-sm'
                          : 'bg-[#F2F6FE] dark:bg-[#050F2B] border-[#DCE7FA] dark:border-[#1C3882]/60 hover:bg-[#E7EFFD] dark:hover:bg-[#0B1C47] hover:border-[#B6CCF4] dark:hover:border-[#2C4DA3]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            'text-[1.7rem] font-black font-display tracking-tight',
                            selected ? 'text-[#07266E] dark:text-white' : 'text-[#071845] dark:text-blue-100'
                          )}
                        >
                          {plan.label}
                        </p>
                        {selected && <CheckCircle2 className="w-4 h-4 text-[#0B3D9E] dark:text-[#FB923C] shrink-0" />}
                      </div>
                      <p
                        className={cn(
                          'text-[1.4rem] font-black mt-2 tabular-nums',
                          selected ? 'text-[#0B3D9E] dark:text-[#FB923C]' : 'text-slate-500 dark:text-blue-200/70'
                        )}
                      >
                        {formatCurrency(plan.price)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Sticky Summary, Rules & Submit */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
          <div className="bg-gradient-to-br from-[#041645] via-[#07266E] to-[#0B3D9E] p-7 lg:p-8 rounded-3xl lg:rounded-[2.4rem] text-white space-y-6 shadow-xl shadow-blue-950/15 border border-blue-400/20">
            <div>
              <p className="text-[1.25rem] uppercase tracking-wider text-blue-200 font-bold mb-1">Order Summary</p>
              <div className="flex items-baseline justify-between border-b border-white/15 pb-4 mt-3">
                <span className="text-[1.4rem] text-blue-100 font-semibold">Selected Package</span>
                <span className="text-[1.5rem] font-black text-white">
                  {selectedPricing.label} ({selectedPricing.enLabel})
                </span>
              </div>
              <div className="pt-4">
                <p className="text-[1.3rem] text-blue-200 font-bold mb-1">Total Cost</p>
                <p className="text-[3.4rem] font-black font-display tabular-nums leading-none">
                  {formatCurrency(grandTotal)}
                </p>
                <p className="text-[1.25rem] font-medium text-blue-200/80 mt-2">
                  Deducted from Deposit Balance ({formatCurrency(currentDeposit)})
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 px-6 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-2xl font-black text-[1.45rem] uppercase tracking-wider active:scale-95 transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 shadow-lg shadow-orange-500/20 cursor-pointer"
            >
              {loading ? (
                <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  <span>Submit Advertisement</span>
                </>
              )}
            </button>
          </div>

          {!rulesLoading && adPostRules && (
            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 p-6 rounded-3xl flex items-start gap-4 transition-colors">
              <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[1.35rem] text-amber-900 dark:text-amber-200 font-bold leading-relaxed whitespace-pre-wrap text-left">
                {adPostRules}
              </p>
            </div>
          )}

          <div className="bg-white dark:bg-[#0A1638] p-6 rounded-3xl border border-[#D7E3F7] dark:border-[#1C3882]/55 space-y-2.5">
            <div className="flex items-center gap-2 text-[#0B3D9E] dark:text-[#FB923C] font-black text-[1.4rem]">
              <ShieldCheck className="w-5 h-5" />
              <span>Placement Info</span>
            </div>
            <p className="text-[1.3rem] text-slate-600 dark:text-blue-200/75 font-medium leading-relaxed">
              Approved ads appear across member dashboards for the full duration. You can monitor and renew campaigns anytime from Posted Ads.
            </p>
          </div>
        </aside>
      </form>

      <BlockedActionModal
        isOpen={Boolean(actionPopup)}
        title={actionPopup?.title || ''}
        message={actionPopup?.message}
        variant={actionPopup?.variant || 'blocked'}
        onClose={() => setActionPopup(null)}
      />
    </div>
  );
}
