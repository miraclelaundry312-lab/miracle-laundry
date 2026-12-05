import React, { useState, useEffect } from 'react';
import { useBranch } from '../context/BranchContext';
import { updateBranchDiscountApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { BranchDataNode } from '../types';
import { getBranchLaunchUrl } from '../utils/branchUrl';
import {
  Building2,
  MapPin,
  Phone,
  User,
  RefreshCw,
  ArrowUpRight,
  Percent,
  Check,
  Tag,
  Sparkles,
} from 'lucide-react';

interface DiscountDraft {
  type: 'percent' | 'fixed';
  value: string;
}

export const AdminPortalPage: React.FC = () => {
  const { branches, isLoading, refreshBranchData, setIsAdminMode } = useBranch();
  const { showToast } = useToast();

  const [drafts, setDrafts] = useState<Record<string, DiscountDraft>>({});
  const [dirtyIds, setDirtyIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    setIsAdminMode(true);
    refreshBranchData();
  }, []);

  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<string, DiscountDraft> = { ...prev };
      branches.forEach((b) => {
        if (dirtyIds[b._id] || savingId === b._id) return;
        const type: 'percent' | 'fixed' =
          b.defaultDiscountType === 'fixed' || b.summary?.defaultDiscountType === 'fixed'
            ? 'fixed'
            : 'percent';
        const val =
          b.defaultDiscountValue !== undefined
            ? b.defaultDiscountValue
            : Number(b.summary?.defaultDiscountValue || 0);
        next[b._id] = { type, value: String(val) };
      });
      return next;
    });
  }, [branches]);

  const handleOpenBranch = (branch: BranchDataNode) => {
    const targetUrl = getBranchLaunchUrl(branch);
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  const handleDraftChange = (branchId: string, patch: Partial<DiscountDraft>) => {
    setDirtyIds((prev) => ({ ...prev, [branchId]: true }));
    setDrafts((prev) => ({
      ...prev,
      [branchId]: {
        type: prev[branchId]?.type || 'percent',
        value: prev[branchId]?.value ?? '0',
        ...patch,
      },
    }));
  };

  const handleSaveDiscount = async (branch: BranchDataNode) => {
    const draft = drafts[branch._id] || { type: 'percent', value: '0' };
    const rawNum = Math.max(0, Number(draft.value) || 0);
    const finalVal = draft.type === 'percent' ? Math.min(100, rawNum) : rawNum;

    setSavingId(branch._id);
    try {
      const res = await updateBranchDiscountApi(branch._id, {
        discountType: draft.type,
        discountValue: finalVal,
      });

      if (res && res.success) {
        showToast(res.message || `Discount updated for ${branch.name}`, 'success');
        setDirtyIds((prev) => ({ ...prev, [branch._id]: false }));
        setDrafts((prev) => ({
          ...prev,
          [branch._id]: { type: draft.type, value: String(finalVal) },
        }));
        await refreshBranchData();
      } else {
        showToast(res?.message || `Failed to update discount for ${branch.name}`, 'error');
      }
    } catch (err: any) {
      showToast(err?.message || `Failed to update discount for ${branch.name}`, 'error');
    } finally {
      setSavingId(null);
    }
  };

  const formatDiscountBadge = (branch: BranchDataNode) => {
    const type = branch.defaultDiscountType || branch.summary?.defaultDiscountType || 'percent';
    const val =
      branch.defaultDiscountValue !== undefined
        ? Number(branch.defaultDiscountValue)
        : Number(branch.summary?.defaultDiscountValue || 0);
    if (!val || val <= 0) return 'No Auto Discount';
    return type === 'percent' ? `${val}% OFF on bills` : `₹${val} OFF on bills`;
  };

  const onlineCount = branches.filter((b) => b.status === 'online').length;

  return (
    <div className="space-y-6 pb-8">
      {/* Executive Header Banner */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white shadow-xl border border-indigo-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="absolute -right-12 -top-12 w-52 h-52 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

        <div className="relative space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-indigo-500/25 text-indigo-200 text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 border border-indigo-400/30">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Branch Access & Discounts
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-[11px] font-bold border border-white/10">
              ● {onlineCount} / {branches.length} Live
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Available Branches
          </h1>
          <p className="text-xs sm:text-sm text-indigo-200/85">
            Open any branch&apos;s live POS URL in a new tab or configure default bill discounts per branch.
          </p>
        </div>

        <button
          onClick={() => refreshBranchData()}
          disabled={isLoading}
          className="relative px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 backdrop-blur-md flex items-center gap-2 shrink-0 transition-all disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Branches</span>
        </button>
      </div>

      {/* Available Branches Grid */}
      {isLoading && branches.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 p-12 rounded-3xl border border-slate-200 dark:border-slate-800 text-center text-xs font-bold text-slate-500">
          Loading available branches...
        </div>
      ) : branches.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 p-12 rounded-3xl border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <Building2 className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No branches available yet
          </p>
          <p className="text-xs text-slate-400">
            Contact your developer to register store endpoints.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {branches.map((branch) => {
            const draft = drafts[branch._id] || { type: 'percent', value: '0' };
            const isSaving = savingId === branch._id;
            const activeDiscountLabel = formatDiscountBadge(branch);
            const hasDiscount = activeDiscountLabel !== 'No Auto Discount';

            return (
              <div
                key={branch._id}
                className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-lg hover:border-indigo-300 dark:hover:border-indigo-700/80 transition-all flex flex-col justify-between gap-5"
              >
                {/* Branch Header & Info */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase border border-indigo-200/60 dark:border-indigo-800/60">
                          {branch.code}
                        </span>
                        <h2 className="text-lg font-black text-slate-900 dark:text-white truncate">
                          {branch.name}
                        </h2>
                        {branch.isSelf && (
                          <span className="px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[10px] font-black uppercase">
                            HQ
                          </span>
                        )}
                      </div>

                      <div className="mt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{branch.location || 'Location unassigned'}</span>
                        </p>
                        <div className="flex items-center gap-3 flex-wrap text-[11px]">
                          {branch.managerName && (
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3 text-slate-400" />
                              {branch.managerName}
                            </span>
                          )}
                          {branch.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {branch.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="shrink-0">
                      {branch.status === 'online' ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1.5 border border-emerald-500/30">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          Online
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-center gap-1.5 border border-rose-500/30">
                          <span className="w-2 h-2 rounded-full bg-rose-500" />
                          Offline
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Active Discount Pill */}
                  <div className="pt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-extrabold border ${
                        hasDiscount
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300/60 dark:border-amber-800'
                          : 'bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Tag className="w-3 h-3" />
                      {activeDiscountLabel}
                    </span>
                  </div>
                </div>

                {/* Per-Branch Auto Discount Control */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Percent className="w-3.5 h-3.5 text-indigo-500" />
                      Default Bill Discount ({branch.code})
                    </label>
                    <span className="text-[10px] text-slate-400">Auto-applied on orders</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDraftChange(branch._id, { type: 'percent' })}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all ${
                          draft.type === 'percent'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        %
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDraftChange(branch._id, { type: 'fixed' })}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all ${
                          draft.type === 'fixed'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        ₹
                      </button>
                    </div>

                    <input
                      type="number"
                      min="0"
                      max={draft.type === 'percent' ? 100 : undefined}
                      step="any"
                      value={draft.value}
                      onChange={(e) => handleDraftChange(branch._id, { value: e.target.value })}
                      placeholder="0"
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/30"
                    />

                    <button
                      type="button"
                      onClick={() => handleSaveDiscount(branch)}
                      disabled={isSaving}
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 disabled:opacity-50 transition-all"
                    >
                      {isSaving ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>{isSaving ? 'Saving...' : 'Apply'}</span>
                    </button>
                  </div>
                </div>

                {/* Open Branch App CTA (Opens Original Branch URL in New Tab) */}
                <button
                  onClick={() => handleOpenBranch(branch)}
                  className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-black shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
                >
                  <span>Open {branch.name}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
