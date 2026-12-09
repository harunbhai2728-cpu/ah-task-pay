import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, cn } from '../lib/utils';
import { Trash2, Link2, Clock, EyeOff, RefreshCw } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { Pagination } from '../components/Pagination';
import { BlockedActionModal } from '../components/BlockedActionModal';

const PAGE_SIZE = 20;

const AD_PRICING = [
  { days: 1, label: '১ দিন', price: 50 },
  { days: 3, label: '৩ দিন', price: 100 },
  { days: 5, label: '৫ দিন', price: 150 },
  { days: 7, label: '৭ দিন', price: 200 },
  { days: 30, label: '১ মাস', price: 600 },
];

export function ManageAds() {
  const { user, profile, isAdmin } = useAuth();
  const isTxBlockedByRating = !isAdmin && (profile?.reviewedCount ?? 0) > 0 && (profile?.rating ?? 100) < 30;
  const [actionPopup, setActionPopup] = useState<{
    title: string;
    message?: string;
    variant?: 'blocked' | 'warning';
  } | null>(null);
  const [ads, setAds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [renewAd, setRenewAd] = useState<any | null>(null);
  const [renewPlan, setRenewPlan] = useState(AD_PRICING[0].days);
  const [renewing, setRenewing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchAds();
  }, [user?.id]);

  const fetchAds = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data, error } = await supabase.from('advertisements').select('*').eq('userId', user.id);
      if (error) throw error;
      setAds(data || []);
    } catch (err) {
      console.error('Error fetching ads:', err);
    } finally {
      setLoading(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteId) return;
    try {
      await supabase.from('advertisements').delete().eq('id', deleteId);
      toast.success('Advertisement deleted');
      fetchAds();
      setDeleteId(null);
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Failed to delete advertisement');
    }
  };

  const handleRenew = async () => {
    if (!renewAd || !user) return;
    try {
      setRenewing(true);
      const selectedPricing = AD_PRICING.find((p) => p.days === renewPlan) || AD_PRICING[0];
      const grandTotal = selectedPricing.price;

      const { data: userDoc, error: userErr } = await supabase
        .from('profiles')
        .select('depositBalance, serialNumber')
        .eq('id', user.id)
        .single();
      if (!userDoc || userErr) throw new Error('User not found');
      const currentDepositBalance = Number(userDoc.depositBalance) || 0;
      if (currentDepositBalance < grandTotal) {
        setActionPopup({
          title: 'Insufficient Balance',
          message: `আপনার পর্যাপ্ত ডিপোজিট ব্যালেন্স নেই। প্রয়োজন ${formatCurrency(grandTotal)}, আছে ${formatCurrency(currentDepositBalance)}।`,
          variant: 'warning',
        });
        return;
      }

      if (isTxBlockedByRating) {
        setActionPopup({
          title: 'এড রিনিউ ব্লক করা হয়েছে',
          variant: 'blocked',
        });
        return;
      }

      const currentExpiry = renewAd.expiresAt ? new Date(renewAd.expiresAt) : new Date();
      const newExpiry = new Date(currentExpiry.getTime());
      if (newExpiry < new Date()) {
        newExpiry.setTime(new Date().getTime() + selectedPricing.days * 24 * 60 * 60 * 1000);
      } else {
        newExpiry.setDate(newExpiry.getDate() + selectedPricing.days);
      }

      const { error: adErr } = await supabase
        .from('advertisements')
        .update({
          durationDays: renewAd.durationDays + selectedPricing.days,
          price: renewAd.price + grandTotal,
          expiresAt: newExpiry.toISOString(),
        })
        .eq('id', renewAd.id);
      if (adErr) throw adErr;

      const { error: updateErr } = await supabase
        .from('profiles')
        .update({
          depositBalance: currentDepositBalance - grandTotal,
        })
        .eq('id', user.id);
      if (updateErr) throw updateErr;

      await supabase.from('transactions').insert([
        {
          userId: user.id,
          userSerial: userDoc.serialNumber || null,
          type: 'ad_purchase',
          amount: grandTotal,
          status: 'completed',
          createdAt: new Date().toISOString(),
        },
      ]);

      toast.success('Ad renewed successfully!');
      setRenewAd(null);
      fetchAds();
    } catch (err: any) {
      const errMsg = String(err?.message || err || '');
      if (errMsg.includes('ব্লক করা হয়েছে')) {
        setActionPopup({
          title: 'এড রিনিউ ব্লক করা হয়েছে',
          variant: 'blocked',
        });
      } else if (errMsg.toLowerCase().includes('insufficient')) {
        setActionPopup({
          title: 'Insufficient Balance',
          message: errMsg,
          variant: 'warning',
        });
      } else {
        toast.error(errMsg || 'Error renewing ad');
      }
    } finally {
      setRenewing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <div className="w-10 h-10 rounded-full border-4 border-[#CEDDF6] dark:border-[#1C3882] border-t-[#0B3D9E] dark:border-t-[#F97316] animate-spin" />
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(ads.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAds = ads.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="w-full space-y-6 lg:space-y-8 pb-16">
      <div className="bg-gradient-to-br from-[#041645] via-[#07266E] to-[#0B3D9E] rounded-3xl lg:rounded-[2.4rem] p-6 sm:p-8 lg:px-10 lg:py-8 shadow-xl shadow-blue-950/15 border border-blue-400/20 text-white">
        <h1 className="text-[2.2rem] sm:text-[2.8rem] lg:text-[3.2rem] font-extrabold mb-1.5 uppercase tracking-tight font-display">
          Posted Ads
        </h1>
        <p className="text-blue-100 font-medium text-[1.4rem] lg:text-[1.5rem]">
          Manage your submitted advertisements. Deleting an ad will not refund the fee.
        </p>
      </div>

      {ads.length === 0 ? (
        <div className="bg-white dark:bg-[#0A1638] rounded-3xl p-12 text-center border border-[#D7E3F7] dark:border-[#1C3882]/55 shadow-sm shadow-blue-950/[0.04] transition-colors">
          <EyeOff className="w-12 h-12 text-[#0B3D9E]/40 dark:text-blue-400/50 mx-auto mb-4" />
          <p className="text-[2rem] font-bold text-[#071845] dark:text-white">No ads found</p>
          <p className="text-[1.4rem] text-slate-500 dark:text-blue-200/70 mt-2">
            You haven&apos;t posted any advertisements yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginatedAds.map((ad) => (
            <div
              key={ad.id}
              className="bg-white dark:bg-[#0A1638] rounded-3xl border border-[#D7E3F7] dark:border-[#1C3882]/55 shadow-sm shadow-blue-950/[0.04] overflow-hidden flex flex-col relative group transition-colors"
            >
              <div className="relative h-48 bg-[#EFF4FC] dark:bg-[#050F2B] shrink-0">
                <img src={ad.image} alt="Ad banner" className="w-full h-full object-cover" />
                <div className="absolute top-4 right-4 flex gap-2">
                  <span
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-[1.15rem] font-black uppercase tracking-wider backdrop-blur-md',
                      ad.status === 'approved'
                        ? 'bg-emerald-500/90 text-white'
                        : ad.status === 'rejected'
                          ? 'bg-red-500/90 text-white'
                          : 'bg-amber-500/90 text-white'
                    )}
                  >
                    {ad.status}
                  </span>
                </div>
              </div>
              <div className="p-6 flex-1 space-y-3">
                <p className="text-[1.4rem] font-bold text-slate-500 dark:text-blue-200/70 flex items-center gap-2">
                  <Link2 className="w-4 h-4 shrink-0" />
                  <a
                    href={ad.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0B3D9E] dark:text-[#FB923C] hover:underline line-clamp-1"
                  >
                    {ad.link}
                  </a>
                </p>
                <p className="text-[1.4rem] font-bold text-[#071845] dark:text-blue-100 flex items-center gap-2">
                  <Clock className="w-4 h-4 shrink-0 text-[#0B3D9E] dark:text-blue-300" />
                  {ad.durationDays} Days Duration
                </p>
                {ad.status === 'approved' && ad.expiresAt && (
                  <p className="text-[1.25rem] font-black text-slate-500 dark:text-blue-200/70 bg-[#F2F6FE] dark:bg-[#050F2B] p-3 rounded-xl border border-[#DCE7FA] dark:border-[#1C3882]/60 tabular-nums">
                    EXPIRES: {new Date(ad.expiresAt?.toMillis ? ad.expiresAt.toMillis() : ad.expiresAt).toLocaleString()}
                  </p>
                )}
              </div>
              <div className="p-4 bg-[#F2F6FE] dark:bg-[#06102B]/80 border-t border-[#D7E3F7] dark:border-[#1C3882]/55 mt-auto flex gap-3">
                <button
                  onClick={() => setRenewAd(ad)}
                  className="flex-1 py-3 bg-[#07266E] hover:bg-[#0B3D9E] text-white rounded-xl font-black uppercase tracking-wider text-[1.2rem] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" /> Renew
                </button>
                <button
                  onClick={() => setDeleteId(ad.id)}
                  className="flex-1 py-3 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded-xl font-black uppercase tracking-wider text-[1.2rem] hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {ads.length > 0 && (
        <Pagination
          currentPage={safePage}
          totalItems={ads.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
          itemLabel="ads"
        />
      )}

      <ConfirmModal
        isOpen={!!deleteId}
        title="Delete Advertisement"
        message="Are you sure you want to delete this ad? This action cannot be undone and you will NOT get any refund."
        onConfirm={executeDelete}
        onCancel={() => setDeleteId(null)}
        confirmText="Delete Ad"
      />

      {renewAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#02081B]/75 backdrop-blur-md">
          <div className="bg-white dark:bg-[#0A1638] border border-[#D7E3F7] dark:border-[#1E3B8A]/60 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-[#E4ECFA] dark:border-[#1C3882]/55">
              <h2 className="text-[2.2rem] font-black uppercase tracking-tight text-[#071845] dark:text-white font-display">
                Renew Ad
              </h2>
              <p className="text-[1.4rem] font-medium text-slate-500 dark:text-blue-200/70 mt-1">
                Select a package to extend your ad duration
              </p>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                {AD_PRICING.map((plan) => (
                  <button
                    key={plan.days}
                    onClick={() => setRenewPlan(plan.days)}
                    className={cn(
                      'p-4 rounded-2xl text-left transition-all border-2 cursor-pointer',
                      renewPlan === plan.days
                        ? 'bg-[#EFF4FC] dark:bg-[#102255] border-[#0B3D9E] dark:border-[#F97316]'
                        : 'bg-[#F2F6FE] dark:bg-[#050F2B] border-[#DCE7FA] dark:border-[#1C3882]/60 hover:bg-[#E7EFFD] dark:hover:bg-[#0B1C47]'
                    )}
                  >
                    <p
                      className={cn(
                        'text-[1.8rem] font-black uppercase tracking-tight',
                        renewPlan === plan.days ? 'text-[#07266E] dark:text-white' : 'text-[#071845] dark:text-blue-100'
                      )}
                    >
                      {plan.label}
                    </p>
                    <p
                      className={cn(
                        'text-[1.4rem] font-bold mt-1 tabular-nums',
                        renewPlan === plan.days ? 'text-[#F97316]' : 'text-slate-500 dark:text-blue-200/70'
                      )}
                    >
                      {formatCurrency(plan.price)}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 bg-[#F2F6FE] dark:bg-[#06102B]/80 border-t border-[#E4ECFA] dark:border-[#1C3882]/55 flex justify-end gap-3">
              <button
                disabled={renewing}
                onClick={() => setRenewAd(null)}
                className="px-6 py-3 bg-white dark:bg-[#102255] text-[#071845] dark:text-blue-100 font-bold text-[1.4rem] rounded-xl border border-[#CEDDF6] dark:border-[#1E3B8A]/65 hover:bg-[#EFF4FC] dark:hover:bg-[#162E6E] transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={renewing}
                onClick={handleRenew}
                className="px-6 py-3 bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-[1.4rem] tracking-wide rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-orange-500/20 cursor-pointer"
              >
                {renewing && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                Confirm Renew
              </button>
            </div>
          </div>
        </div>
      )}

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
