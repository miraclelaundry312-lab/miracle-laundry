import React from 'react';
import { MasterDashboardData } from '../../types';
import {
  Building2,
  TrendingUp,
  ShoppingBag,
  Users,
  Receipt,
  MapPin,
  Sparkles,
  Zap,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

interface MasterChainDashboardViewProps {
  data: MasterDashboardData | null;
  onSelectBranch: (branchId: string) => void;
}

export const MasterChainDashboardView: React.FC<MasterChainDashboardViewProps> = ({
  data,
  onSelectBranch,
}) => {
  const totals = data?.networkTotals;

  return (
    <div className="space-y-6 pb-8">
      {/* Executive Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white shadow-xl border border-indigo-500/20">
        <div className="absolute -right-12 -top-12 w-52 h-52 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-14 w-44 h-44 rounded-full bg-violet-500/20 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-indigo-500/25 text-indigo-200 text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 border border-indigo-400/30">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Admin Control Center
              </span>
              {totals && (
                <span className="px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-[11px] font-bold border border-white/10">
                  ● {totals.onlineBranches} / {totals.totalBranches} Branches Live
                </span>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Miracle Laundry — Branch Summary
            </h2>
            <p className="text-xs sm:text-sm text-indigo-200/85 max-w-xl">
              Live store status, daily activity, and quick access across every Miracle Laundry branch.
            </p>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Revenue
            </span>
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            ₹{(totals?.totalRevenue || 0).toLocaleString('en-IN')}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-bold">
            <span>+₹{(totals?.todaySales || 0).toLocaleString('en-IN')} today</span>
            <span className="text-slate-400 font-normal">• all branches</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Orders
            </span>
            <div className="p-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            {(totals?.totalOrders || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-violet-600 dark:text-violet-400 font-bold">
            {totals?.activeOrders || 0} active in process
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Customers
            </span>
            <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            {(totals?.totalCustomers || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-400">Registered across branches</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Pending Balance
            </span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400">
            ₹{(totals?.totalPendingBalance || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-400">Outstanding customer dues</p>
        </div>
      </div>

      {/* Store Performance Breakdown */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-500" /> Store Breakdown
            </h3>
            <p className="text-xs text-slate-500">
              Click any store to open its full branch dashboard
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {data?.branchesData?.map((branch, idx) => {
            const s = branch.summary;
            const totRev = totals?.totalRevenue || 1;
            const sharePct = s ? Math.round((s.totalRevenue / totRev) * 100) : 0;

            return (
              <div
                key={branch._id}
                className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-3 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-xs font-black flex items-center justify-center shadow-xs">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                          {branch.name}
                        </h4>
                        <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-black uppercase">
                          {branch.code}
                        </span>
                        {branch.isSelf && (
                          <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase">
                            HQ
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" />
                        <span>{branch.location || 'Location unassigned'}</span>
                      </p>
                    </div>
                  </div>

                  {s ? (
                    <div className="flex items-center gap-4 flex-wrap text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Today</span>
                        <span className="font-black text-emerald-600 dark:text-emerald-400">
                          ₹{s.todaySales.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">This Month</span>
                        <span className="font-black text-slate-900 dark:text-white">
                          ₹{s.monthSales.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Orders</span>
                        <span className="font-black text-slate-900 dark:text-white">
                          {s.totalOrders}
                        </span>
                      </div>
                      <button
                        onClick={() => onSelectBranch(branch._id)}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all"
                      >
                        <span>Open Branch</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-rose-500 font-bold">
                      <XCircle className="w-4 h-4" /> Store Offline
                    </span>
                  )}
                </div>

                <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(sharePct, 2)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Activity Across Branches */}
      {data?.recentNetworkOrders && data.recentNetworkOrders.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-indigo-500" /> Recent Branch Orders
            </h3>
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Latest 10
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentNetworkOrders.map((ord: any, idx) => (
              <div
                key={ord._id || idx}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-0.5 rounded-md bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase">
                    {ord.branchName}
                  </span>
                  <div>
                    <span className="font-black text-xs text-slate-900 dark:text-white">
                      #{ord.orderNumber}
                    </span>
                    <span className="text-xs text-slate-500 ml-1.5">
                      • {ord.customerSnapshot?.name || 'Customer'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {ord.status}
                  </span>
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    ₹{(ord.totalAmount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
