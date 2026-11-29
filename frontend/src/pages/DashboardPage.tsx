import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fetchDashboardStats,
  fetchSettings,
  updateOrderStatusApi,
  recordOrderPaymentApi,
  prefetchAllAppData,
} from '../services/api';
import { DashboardStats, Order, OrderStatus, Setting, Customer, Payment, MonthPendingGroup } from '../types';
import { useBranch } from '../context/BranchContext';
import { MasterChainDashboardView } from '../components/dashboard/MasterChainDashboardView';
import { StatusBadge } from '../components/ui/Badge';
import { OrderDetailModal } from '../components/orders/OrderDetailModal';
import { InvoiceView } from '../components/invoice/InvoiceView';
import { PaymentModal } from '../components/orders/PaymentModal';
import {
  ShoppingBag,
  Clock,
  WashingMachine,
  CheckCircle,
  PackageCheck,
  DollarSign,
  TrendingUp,
  Users,
  PlusCircle,
  UserPlus,
  ArrowRight,
  BellRing,
  RefreshCw,
  Filter,
  X,
  CreditCard,
  Printer,
  Smartphone,
  Edit,
  Eye,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Receipt,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Calendar,
  MapPin,
  ArrowUpRight,
  AlertCircle,
} from 'lucide-react';

type CardType = 'orders' | 'payments' | 'active' | 'customers' | 'overdue' | 'delivered_orders';

export const DashboardPage: React.FC = () => {
  const { selectedBranchId, setSelectedBranchId, selectedBranch, masterData, isAdminMode } = useBranch();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [setting, setSetting] = useState<Setting | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [branchLoadError, setBranchLoadError] = useState<string | null>(null);

  // Selected Active Metric Card (Default: 'orders')
  const [activeCard, setActiveCard] = useState<CardType>('orders');

  // Lists for each metric category
  const [ordersList, setOrdersList] = useState<Order[]>([]);
  const [paymentsList, setPaymentsList] = useState<any[]>([]);
  const [activeOrdersList, setActiveOrdersList] = useState<Order[]>([]);
  const [deliveredOrdersList, setDeliveredOrdersList] = useState<Order[]>([]);
  const [newCustomersList, setNewCustomersList] = useState<Customer[]>([]);
  const [overdueOrdersList, setOverdueOrdersList] = useState<Order[]>([]);

  // All-time pending dues across all months (unrestricted by date filters)
  const [allTimePendingOrders, setAllTimePendingOrders] = useState<Order[]>([]);
  const [allTimePendingByMonth, setAllTimePendingByMonth] = useState<MonthPendingGroup[]>([]);
  const [overdueViewMode, setOverdueViewMode] = useState<'filter' | 'all_months'>('filter');
  const [expandedMonthKeys, setExpandedMonthKeys] = useState<string[]>([]);
  const [monthPages, setMonthPages] = useState<{ [monthKey: string]: number }>({});
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  // Pagination states for Dashboard Table
  const [dashPage, setDashPage] = useState<number>(1);
  const [dashLimit, setDashLimit] = useState<number>(10);

  // Collapsible Filter Drawer State
  const [isFilterExpanded, setIsFilterExpanded] = useState<boolean>(false);

  // Filter States
  const [preset, setPreset] = useState<string>('current_month');
  const [paymentStatus, setPaymentStatus] = useState<string>('');
  const [orderStatus, setOrderStatus] = useState<string>('');
  const [dateType, setDateType] = useState<string>('orderDate');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Modals state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  const navigate = useNavigate();

  const toggleMonthExpansion = (key: string) => {
    setExpandedMonthKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleAllMonths = () => {
    if (expandedMonthKeys.length === allTimePendingByMonth.length) {
      setExpandedMonthKeys([]);
    } else {
      setExpandedMonthKeys(allTimePendingByMonth.map((m) => m.monthKey));
    }
  };

  const loadData = async () => {
    if (isAdminMode && selectedBranchId === 'all') {
      return;
    }
    // If a custom date range is partially selected, wait until both From and To dates are set
    if ((dateFrom && !dateTo) || (!dateFrom && dateTo)) {
      return;
    }
    setIsLoading(true);
    setBranchLoadError(null);
    try {
      const [dashRes, setRes] = await Promise.all([
        fetchDashboardStats({
          preset,
          paymentStatus,
          status: orderStatus,
          dateType,
          dateFrom,
          dateTo,
        }),
        fetchSettings(),
      ]);

      if (dashRes.success) {
        const allOrds = dashRes.ordersList || dashRes.recentOrders || [];
        const delOrds = (dashRes.deliveredOrdersList && dashRes.deliveredOrdersList.length > 0)
          ? dashRes.deliveredOrdersList
          : allOrds.filter((o: any) => /^delivered$/i.test(o.status || ''));

        const calculatedDeliveredRevenue = dashRes.stats?.deliveredRevenue ?? delOrds.reduce((sum: number, o: any) => {
          const paid = o.paymentStatus === 'Paid' ? Number(o.totalAmount || 0) : Number(o.advancePaid || 0);
          return sum + paid;
        }, 0);

        setStats({
          ...dashRes.stats,
          deliveredOrders: dashRes.stats?.deliveredOrders ?? delOrds.length,
          deliveredRevenue: calculatedDeliveredRevenue,
        });

        setOrdersList(allOrds);
        setPaymentsList(dashRes.paymentsList || []);
        setActiveOrdersList(dashRes.activeOrdersList || dashRes.pendingReminders || []);
        setDeliveredOrdersList(delOrds);
        setNewCustomersList(dashRes.newCustomersList || []);
        setOverdueOrdersList(dashRes.overdueOrdersList || dashRes.pendingReminders || []);

        const pendingOrds = dashRes.allTimePendingOrders || [];
        const byMonth: MonthPendingGroup[] = dashRes.allTimePendingByMonth || [];
        setAllTimePendingOrders(pendingOrds);
        setAllTimePendingByMonth(byMonth);
        
      }
      if (setRes.success) {
        setSetting(setRes.setting);
      }
    } catch (err: any) {
      console.error('Error loading dashboard data:', err);
      if (isAdminMode && selectedBranch && !selectedBranch.isSelf) {
        setBranchLoadError(err?.message || `Failed to load live dashboard from ${selectedBranch.name}.`);
      }
    } finally {
      setIsLoading(false);
      setTimeout(() => {
        prefetchAllAppData();
      }, 50);
    }
  };

  useEffect(() => {
    // Wait until both From Date and To Date are selected before triggering filter
    if ((dateFrom && !dateTo) || (!dateFrom && dateTo)) {
      return;
    }
    loadData();
    setDashPage(1);
  }, [preset, paymentStatus, orderStatus, dateType, dateFrom, dateTo, selectedBranchId, isAdminMode]);

  useEffect(() => {
    setDashPage(1);
  }, [activeCard]);

  const currencySymbol = setting?.currencySymbol || '₹';

  const handleQuickStatusUpdate = async (orderId: string, newStatus: OrderStatus) => {
    try {
      await updateOrderStatusApi(orderId, newStatus);
      loadData();
    } catch (err) {
      console.error('Failed to bump status:', err);
    }
  };

  const handlePresetSelect = (p: string) => {
    setPreset(p);
    setDateFrom('');
    setDateTo('');
  };

  const handleClearFilters = () => {
    setPreset('current_month');
    setPaymentStatus('');
    setOrderStatus('');
    setDateType('orderDate');
    setDateFrom('');
    setDateTo('');
  };

  const handleWhatsAppShare = (ord: Order) => {
    const mobile = ord.customerSnapshot.mobile.replace(/\D/g, '');
    const receiptUrl = `${window.location.origin}/receipt/${ord.orderNumber}?r=${ord.orderNumber}`;
    const text = `Hello *${ord.customerSnapshot.name}*,\n\nYour official laundry invoice & receipt for Order *#${ord.orderNumber}* from *${setting?.shopName || 'Miracle Laundry'}* is ready!\n\n📋 *Invoice Summary*:\n• Status: ${ord.status}\n• Payment: ${ord.paymentStatus}\n• Total Amount: ${currencySymbol}${ord.totalAmount}\n• Advance Paid: ${currencySymbol}${ord.advancePaid}\n• Remaining Balance: ${currencySymbol}${ord.remainingBalance}\n\n🔗 *View / Print Invoice Directly*:\n${receiptUrl}\n\nThank you for choosing ${setting?.shopName || 'Miracle Laundry'}!`;
    const url = `https://wa.me/${mobile.length === 10 ? '91' + mobile : mobile}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const presetOptions = [
    { id: 'today', label: 'Today' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: 'current_week', label: 'Current Week' },
    { id: 'current_month', label: 'Current Month' },
    { id: 'current_year', label: 'Current Year' },
    { id: 'last_7_days', label: 'Last 7 Days' },
    { id: 'last_30_days', label: 'Last 30 Days' },
    { id: 'last_365_days', label: 'Last 365 Days' },
    { id: '', label: 'All Time' },
  ];

  const statusOptions: OrderStatus[] = [
    'Received',
    'Washing',
    'Drying',
    'Ironing',
    'Packing',
    'Ready for Delivery',
    'Delivered',
    'Cancelled',
  ];

  const formatDateTime = (dateStr?: string | Date) => {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return 'N/A';
    return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
  };

  const activePresetLabel = presetOptions.find((p) => p.id === preset)?.label || 'All Time';

  // Active Category List & Pagination math
  const processedCustomersList = newCustomersList.map((c) => {
    const custOrders = ordersList.filter(
      (o: any) =>
        (o.customerId && String(o.customerId) === String(c._id)) ||
        (o.customer && String(typeof o.customer === 'object' ? o.customer._id : o.customer) === String(c._id)) ||
        (o.customerSnapshot && o.customerSnapshot.mobile === c.mobile)
    );
    return {
      ...c,
      totalOrders: Math.max(c.totalOrders || 0, custOrders.length),
      totalSpent: Math.max(
        c.totalSpent || 0,
        custOrders.reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0)
      ),
    };
  });

  const activeList: any[] = activeCard === 'orders' ? ordersList
    : activeCard === 'payments' ? paymentsList
    : activeCard === 'active' ? activeOrdersList
    : activeCard === 'customers' ? processedCustomersList
    : activeCard === 'delivered_orders' ? deliveredOrdersList
    : overdueOrdersList;

  const totalDashRecords = activeList.length;
  const totalDashPages = Math.ceil(totalDashRecords / dashLimit) || 1;
  const paginatedList = activeList.slice((dashPage - 1) * dashLimit, dashPage * dashLimit);

  // Only render chain overview when Admin Mode is on "All Branches"
  if (isAdminMode && selectedBranchId === 'all') {
    return (
      <MasterChainDashboardView
        data={masterData}
        onSelectBranch={(id) => setSelectedBranchId(id)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-6 pb-12">
      {/* Selected Branch Context Banner in Admin Mode (identical full dashboard for HQ & remote branches) */}
      {isAdminMode && selectedBranch && (
        <div className="glass-card p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-emerald-500/25 bg-emerald-50/40 dark:bg-emerald-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase">
                {selectedBranch.code}
              </span>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                {selectedBranch.name}
              </h2>
              {selectedBranch.isSelf && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase">
                  Primary HQ
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{selectedBranch.location || 'Location unassigned'}</span>
              {selectedBranch.phone && (
                <>
                  <span className="opacity-40">•</span>
                  <span>{selectedBranch.phone}</span>
                </>
              )}
              {selectedBranch.managerName && (
                <>
                  <span className="opacity-40">•</span>
                  <span>Manager: {selectedBranch.managerName}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setSelectedBranchId('all')}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all"
            >
              &larr; View All Branches
            </button>
            {!selectedBranch.isSelf && selectedBranch.url && (
              <a
                href={selectedBranch.url}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition-all"
              >
                <span>Open Branch POS</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {branchLoadError && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-800 dark:text-rose-200">
              <p className="font-bold">Could not load live data from {selectedBranch?.name || 'selected branch'}</p>
              <p className="opacity-85 mt-0.5">{branchLoadError}</p>
            </div>
          </div>
          <button
            onClick={loadData}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}
      {/* Header Banner & Quick Action Buttons (Hidden on Desktop, Visible on Mobile) */}
      <div className="md:hidden flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 bg-gradient-to-r from-brand-600 to-cyan-600 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 text-white shadow-lg shadow-brand-600/20">
        <div>
          <h1 className="text-sm sm:text-2xl font-black tracking-tight">
            Dashboard Overview
          </h1>
          <p className="hidden sm:block text-xs sm:text-sm text-brand-100 mt-1">
            Welcome back! Click any key metric card below to filter live records.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => navigate('/orders/new')}
            className="flex-1 sm:flex-initial px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl bg-white text-brand-700 hover:bg-brand-50 text-[11px] sm:text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition-all"
          >
            <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-600" />
            <span>New Order</span>
          </button>
          <button
            onClick={() => navigate('/customers')}
            className="flex-1 sm:flex-initial px-3 py-1.5 sm:px-3.5 sm:py-2.5 rounded-xl sm:rounded-2xl bg-white/10 hover:bg-white/20 text-white text-[11px] sm:text-xs font-semibold backdrop-blur-md flex items-center justify-center gap-1.5 transition-all"
          >
            <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Customer</span>
          </button>
          <button
            onClick={loadData}
            title="Refresh Dashboard"
            className="p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-all shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* COLLAPSIBLE DASHBOARD FILTERS ACCORDION (Sits right at top on Desktop) */}
      <div className="glass-card p-3 sm:p-5 border-l-4 border-l-brand-600 space-y-2.5 relative overflow-hidden">
        {/* Animated Loading Bar across the top of Filter Card */}
        {isLoading && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-brand-500 via-cyan-400 to-brand-600 animate-pulse" />
        )}
        {/* Header Summary & Toggle Bar */}
        <div className="flex flex-row justify-between items-center gap-2">
          <div className="flex items-center gap-2 overflow-hidden">
            <Filter className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
            <h2 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
              Filters
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300 font-bold text-[10px] border border-brand-200 truncate flex items-center gap-1.5">
              {isLoading && <RefreshCw className="w-2.5 h-2.5 animate-spin text-brand-600 shrink-0" />}
              <span>{dateFrom && dateTo ? 'Custom' : (dateFrom || dateTo) ? 'Selecting Range...' : activePresetLabel}</span>
              {isLoading && <span className="text-[9px] font-semibold text-brand-600 animate-pulse">(Updating...)</span>}
              {!isLoading && (dateFrom && !dateTo) && (
                <span className="text-[9px] font-semibold text-amber-600 dark:text-amber-400 animate-pulse">(Select To Date)</span>
              )}
              {!isLoading && (!dateFrom && dateTo) && (
                <span className="text-[9px] font-semibold text-amber-600 dark:text-amber-400 animate-pulse">(Select From Date)</span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Action Buttons for Desktop View */}
            <div className="hidden md:flex items-center gap-2 mr-2">
              <button
                onClick={() => navigate('/orders/new')}
                className="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-extrabold shadow-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>New Order</span>
              </button>
              <button
                onClick={() => navigate('/customers')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
              >
                <UserPlus className="w-4 h-4 text-brand-600" />
                <span>Customer</span>
              </button>
              <button
                onClick={loadData}
                title="Refresh Dashboard"
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {(preset || paymentStatus || orderStatus || dateFrom || dateTo) && (
              <button
                onClick={handleClearFilters}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-0.5"
              >
                <X className="w-3 h-3" /> Clear
              </button>
            )}

            <button
              onClick={() => setIsFilterExpanded((prev) => !prev)}
              className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-all"
            >
              <span>{isFilterExpanded ? 'Hide' : 'Filter'}</span>
              {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Content Body */}
        {isFilterExpanded && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3 animate-in fade-in zoom-in-95 duration-150">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Presets
              </span>
              <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
                {presetOptions.map((p) => {
                  const active = preset === p.id && !dateFrom && !dateTo;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handlePresetSelect(p.id)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                        active
                          ? 'bg-brand-600 text-white shadow-sm ring-1 ring-brand-700'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {active && isLoading && <RefreshCw className="w-2.5 h-2.5 animate-spin text-white shrink-0" />}
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Payment</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="w-full px-2 py-1.5 text-[11px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                >
                  <option value="">All Payment</option>
                  <option value="Paid">Paid</option>
                  <option value="Partially Paid">Partially Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Order Status</label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value)}
                  className="w-full px-2 py-1.5 text-[11px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                >
                  <option value="">All Statuses</option>
                  {statusOptions.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Date Type</label>
                <select
                  value={dateType}
                  onChange={(e) => setDateType(e.target.value)}
                  className="w-full px-2 py-1.5 text-[11px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                >
                  <option value="orderDate">Order Date</option>
                  <option value="expectedDeliveryDate">Delivery Date</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">From Date</label>
                <input
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(e) => { setDateFrom(e.target.value); setPreset(''); }}
                  className={`w-full px-2 py-1.5 text-[11px] rounded-xl border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none transition-all ${
                    !dateFrom && dateTo
                      ? 'border-brand-500 ring-2 ring-brand-500/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {!dateFrom && dateTo && (
                  <p className="text-[9px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5">Select From Date</p>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">To Date</label>
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(e) => { setDateTo(e.target.value); setPreset(''); }}
                  className={`w-full px-2 py-1.5 text-[11px] rounded-xl border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none transition-all ${
                    dateFrom && !dateTo
                      ? 'border-brand-500 ring-2 ring-brand-500/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {dateFrom && !dateTo && (
                  <p className="text-[9px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5">Select To Date to filter</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* THE 6 DYNAMIC KEY METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
        {/* CARD 1: Orders */}
        <div
          onClick={() => setActiveCard('orders')}
          className={`col-span-1 glass-card p-3 sm:p-4 flex flex-col justify-between cursor-pointer transition-all duration-200 select-none ${
            activeCard === 'orders'
              ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50/50 dark:bg-blue-950/50 shadow-md'
              : 'hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 truncate">Orders</span>
            <div className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400 shrink-0">
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            {isLoading ? (
              <div className="h-6 sm:h-7 w-16 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg mt-1" />
            ) : (
              <p className="text-base sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                {stats?.totalOrders ?? ordersList.length}
              </p>
            )}
            <p className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mt-0.5 truncate">
              Total: {currencySymbol}{(stats?.totalBilled ?? ordersList.reduce((sum: number, o: any) => sum + Number(o.totalAmount || 0), 0)).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* CARD 2: Payments Received */}
        <div
          onClick={() => setActiveCard('payments')}
          className={`col-span-1 glass-card p-3 sm:p-4 flex flex-col justify-between cursor-pointer transition-all duration-200 select-none ${
            activeCard === 'payments'
              ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/50 shadow-md'
              : 'hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 truncate">Income</span>
            <div className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 shrink-0">
              <DollarSign className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            {isLoading ? (
              <div className="h-6 sm:h-7 w-20 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg mt-1" />
            ) : (
              <p className="text-base sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 truncate">
                {currencySymbol}{stats?.paymentsReceived ?? (paymentsList.length > 0 ? paymentsList : ordersList).reduce((acc, o: any) => acc + (o.amount || o.advancePaid || 0), 0)}
              </p>
            )}
            <p className="hidden sm:block text-[10px] font-semibold text-emerald-600 mt-0.5">View income</p>
          </div>
        </div>

        {/* CARD 3: Active Orders */}
        <div
          onClick={() => setActiveCard('active')}
          className={`col-span-1 glass-card p-3 sm:p-4 flex flex-col justify-between cursor-pointer transition-all duration-200 select-none ${
            activeCard === 'active'
              ? 'ring-2 ring-cyan-500 border-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/50 shadow-md'
              : 'hover:border-cyan-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 truncate">Active</span>
            <div className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-cyan-100 text-cyan-600 dark:bg-cyan-950 dark:text-cyan-400 shrink-0">
              <WashingMachine className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            {isLoading ? (
              <div className="h-6 sm:h-7 w-16 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg mt-1" />
            ) : (
              <p className="text-base sm:text-2xl font-black text-cyan-600 dark:text-cyan-400 truncate">
                {stats?.activeOrders ?? activeOrdersList.length}
              </p>
            )}
            <p className="hidden sm:block text-[10px] font-semibold text-cyan-600 mt-0.5">View active</p>
          </div>
        </div>

        {/* CARD 4: Delivered Orders */}
        <div
          onClick={() => setActiveCard('delivered_orders')}
          className={`col-span-1 glass-card p-3 sm:p-4 flex flex-col justify-between cursor-pointer transition-all duration-200 select-none ${
            activeCard === 'delivered_orders'
              ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/50 shadow-md'
              : 'hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 truncate">Delivered</span>
            <div className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 shrink-0">
              <PackageCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            {isLoading ? (
              <div className="h-6 sm:h-7 w-16 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg mt-1" />
            ) : (
              <p className="text-base sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 truncate">
                {stats?.deliveredOrders ?? deliveredOrdersList.length}
              </p>
            )}
            <p className="hidden sm:block text-[10px] font-semibold text-emerald-600 mt-0.5">View delivered</p>
          </div>
        </div>

        {/* CARD 5: New Customers */}
        <div
          onClick={() => setActiveCard('customers')}
          className={`col-span-1 glass-card p-3 sm:p-4 flex flex-col justify-between cursor-pointer transition-all duration-200 select-none ${
            activeCard === 'customers'
              ? 'ring-2 ring-indigo-500 border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/50 shadow-md'
              : 'hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 truncate">Customers</span>
            <div className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 shrink-0">
              <Users className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            {isLoading ? (
              <div className="h-6 sm:h-7 w-16 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg mt-1" />
            ) : (
              <p className="text-base sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                {stats?.totalCustomers ?? newCustomersList.length}
              </p>
            )}
            <p className="hidden sm:block text-[10px] font-semibold text-indigo-600 mt-0.5">View customers</p>
          </div>
        </div>

        {/* CARD 6: Overdue Orders */}
        <div
          onClick={() => setActiveCard('overdue')}
          className={`col-span-1 glass-card p-3 sm:p-4 flex flex-col justify-between cursor-pointer transition-all duration-200 select-none ${
            activeCard === 'overdue'
              ? 'ring-2 ring-rose-500 border-rose-500 bg-rose-50/50 dark:bg-rose-950/50 shadow-md'
              : 'hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 truncate">Overdue</span>
            <div className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400 shrink-0">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 sm:mt-3">
            {isLoading ? (
              <div className="h-6 sm:h-7 w-16 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg mt-1" />
            ) : (
              <p className="text-base sm:text-2xl font-black text-rose-600 dark:text-rose-400 truncate">
                {stats?.overdueOrders ?? overdueOrdersList.length}
              </p>
            )}
            <div className="mt-0.5 space-y-0.5">
              <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate">
                Due: {currencySymbol}{overdueOrdersList.reduce((sum: number, o: any) => sum + Math.max(0, o.remainingBalance !== undefined ? Number(o.remainingBalance) : (Number(o.totalAmount || 0) - Number(o.advancePaid || 0))), 0).toLocaleString('en-IN')}
              </p>
              <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 truncate">
                All Months: {currencySymbol}{(stats?.allTimePendingTotal ?? allTimePendingOrders.reduce((sum, o: any) => sum + Math.max(0, o.remainingBalance !== undefined ? Number(o.remainingBalance) : (Number(o.totalAmount || 0) - Number(o.advancePaid || 0))), 0)).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* DYNAMIC CONTENT CONTAINER (SWITCHES BASED ON SELECTED CARD) */}
      <div className="glass-card p-4 sm:p-6 border-t-4 border-t-brand-600 space-y-4 relative overflow-hidden">
        {isLoading && (
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-brand-500 via-cyan-400 to-brand-600 animate-pulse" />
        )}
        {/* CONTAINER HEADER TITLE */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              {activeCard === 'orders' && <ShoppingBag className="w-4 h-4 text-blue-500" />}
              {activeCard === 'payments' && <DollarSign className="w-4 h-4 text-emerald-500" />}
              {activeCard === 'active' && <WashingMachine className="w-4 h-4 text-cyan-500" />}
              {activeCard === 'delivered_orders' && <PackageCheck className="w-4 h-4 text-emerald-500" />}
              {activeCard === 'customers' && <Users className="w-4 h-4 text-indigo-500" />}
              {activeCard === 'overdue' && <AlertTriangle className="w-4 h-4 text-rose-500" />}

              <span>
                {activeCard === 'orders' && `All Filtered Orders (${totalDashRecords})`}
                {activeCard === 'payments' && `Payments Collected (${totalDashRecords})`}
                {activeCard === 'active' && `Active Orders (${totalDashRecords})`}
                {activeCard === 'delivered_orders' && `Delivered Orders (${totalDashRecords})`}
                {activeCard === 'customers' && `Customers (${totalDashRecords})`}
                {activeCard === 'overdue' && (
                  overdueViewMode === 'filter'
                    ? `Overdue Orders (${overdueOrdersList.length})`
                    : `All-Time Dues by Month (${stats?.allTimePendingCount ?? allTimePendingOrders.length})`
                )}
              </span>

              {isLoading && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300 text-[10px] font-bold border border-brand-200 animate-pulse">
                  <RefreshCw className="w-2.5 h-2.5 animate-spin text-brand-600" />
                  Updating records...
                </span>
              )}
            </h3>
            <p className="hidden sm:block text-xs text-slate-500 mt-0.5">
              {activeCard === 'orders' && 'Showing all orders matching filter criteria.'}
              {activeCard === 'payments' && 'Showing payment collection receipts matching filter criteria.'}
              {activeCard === 'active' && 'Active orders currently in washing, drying, ironing, packing, or ready for delivery.'}
              {activeCard === 'delivered_orders' && 'Showing completed orders that have been delivered.'}
              {activeCard === 'customers' && 'Showing new customer profiles registered during selected period.'}
              {activeCard === 'overdue' && (
                overdueViewMode === 'filter'
                  ? 'Showing orders with pending balance in selected period.'
                  : ''
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeCard === 'overdue' && (
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                <button
                  onClick={() => setOverdueViewMode('filter')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    overdueViewMode === 'filter'
                      ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <span>Selected Period</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300 font-extrabold">
                    {overdueOrdersList.length}
                  </span>
                </button>
                <button
                  onClick={() => setOverdueViewMode('all_months')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    overdueViewMode === 'all_months'
                      ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>All-Time by Month</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300 font-extrabold">
                    {stats?.allTimePendingCount ?? allTimePendingOrders.length}
                  </span>
                </button>
              </div>
            )}

            <button
              onClick={() => navigate(activeCard === 'customers' ? '/customers' : '/orders')}
              className="text-xs font-bold text-brand-600 hover:text-brand-700 dark:text-brand-400 flex items-center gap-1 self-start sm:self-auto"
            >
              <span>View All {activeCard === 'customers' ? 'Customers' : 'Orders'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* SKELETON TABLE SHIMMER LOADER WHEN FETCHING BACKEND DATA */}
        {isLoading ? (
          <div className="py-4 space-y-3 animate-pulse">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="h-4 w-44 bg-slate-200 dark:bg-slate-700 rounded-md" />
              <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded-md" />
            </div>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-700" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-28 bg-slate-200 dark:bg-slate-700 rounded-md" />
                    <div className="h-3 w-40 bg-slate-100 dark:bg-slate-800 rounded-md" />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-5 w-16 bg-slate-200 dark:bg-slate-700 rounded-full" />
                  <div className="h-7 w-20 bg-slate-200 dark:bg-slate-700 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
        {/* --- VIEW 1: ORDERS LIST (activeCard === 'orders' | 'delivered_orders') --- */}
        {(activeCard === 'orders' || activeCard === 'delivered_orders') && (
          <div>
            {paginatedList.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">No orders found matching filters.</div>
            ) : (
              <div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Order ID</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Order Date & Time</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Order Status (Dropdown)</th>
                        <th className="py-3 px-4">Payment</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                      {(paginatedList as Order[]).map((ord) => (
                        <tr key={ord._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-4 font-bold text-brand-600 dark:text-brand-400 whitespace-nowrap">
                            <button onClick={() => setSelectedOrder(ord)} className="hover:underline">
                              #{ord.orderNumber}
                            </button>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold">{ord.customerSnapshot?.name || 'Walk-in'}</p>
                            <p className="text-[10px] text-slate-400">+91 {ord.customerSnapshot?.mobile}</p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                            {formatDateTime(ord.orderDate)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-extrabold text-slate-900 dark:text-white">{currencySymbol}{ord.totalAmount}</p>
                            {ord.remainingBalance > 0 ? (
                              <p className="text-[10px] text-rose-500 font-semibold">Bal: {currencySymbol}{ord.remainingBalance}</p>
                            ) : (
                              <p className="text-[10px] text-emerald-600 font-medium">Paid</p>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={ord.status}
                              onChange={(e) => handleQuickStatusUpdate(ord._id, e.target.value as OrderStatus)}
                              className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-brand-500"
                            >
                              {statusOptions.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={ord.paymentStatus} size="sm" />
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button onClick={() => handleWhatsAppShare(ord)} title="WhatsApp" className="p-2 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-colors">
                                <Smartphone className="w-4 h-4" />
                              </button>
                              <button onClick={() => { setSelectedOrder(ord); setShowInvoiceModal(true); }} title="Print" className="p-2 rounded-xl bg-brand-50 text-brand-600 hover:bg-brand-600 hover:text-white transition-colors">
                                <Printer className="w-4 h-4" />
                              </button>
                              <button onClick={() => setSelectedOrder(ord)} title="Edit" className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition-colors">
                                <Edit className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                  {(paginatedList as Order[]).map((ord) => (
                    <div key={ord._id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                        <button onClick={() => setSelectedOrder(ord)} className="font-black text-sm text-brand-600 dark:text-brand-400">
                          #{ord.orderNumber}
                        </button>
                        <StatusBadge status={ord.paymentStatus} size="sm" />
                      </div>
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-xs text-slate-900 dark:text-white">{ord.customerSnapshot?.name}</p>
                          <p className="text-[11px] text-slate-500">+91 {ord.customerSnapshot?.mobile}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-sm text-slate-900 dark:text-white">{currencySymbol}{ord.totalAmount}</p>
                          {ord.remainingBalance > 0 && <p className="text-[10px] text-rose-500 font-bold">Bal: {currencySymbol}{ord.remainingBalance}</p>}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-[11px] flex justify-between">
                        <span className="text-slate-400">Order Date & Time:</span>
                        <span className="font-bold">{formatDateTime(ord.orderDate)}</span>
                      </div>
                      <select
                        value={ord.status}
                        onChange={(e) => handleQuickStatusUpdate(ord._id, e.target.value as OrderStatus)}
                        className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {statusOptions.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <button onClick={() => handleWhatsAppShare(ord)} className="py-2 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1">
                          <Smartphone className="w-3.5 h-3.5" /> WhatsApp
                        </button>
                        <button onClick={() => { setSelectedOrder(ord); setShowInvoiceModal(true); }} className="py-2 rounded-xl bg-brand-50 text-brand-700 font-bold text-xs flex items-center justify-center gap-1">
                          <Printer className="w-3.5 h-3.5" /> Print
                        </button>
                        <button onClick={() => setSelectedOrder(ord)} className="py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center gap-1">
                          <Edit className="w-3.5 h-3.5" /> Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- VIEW 2: PAYMENTS RECEIVED LIST (activeCard === 'payments') --- */}
        {activeCard === 'payments' && (
          <div>
            {paginatedList.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">No payment records found for selected filters.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Order #</th>
                      <th className="py-3 px-4">Customer Name</th>
                      <th className="py-3 px-4">Payment Method</th>
                      <th className="py-3 px-4">Paid Date & Time</th>
                      <th className="py-3 px-4 text-right">Amount Collected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                    {paginatedList.map((p, idx) => (
                      <tr key={p._id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-4 font-bold text-brand-600 dark:text-brand-400">
                          #{p.orderNumber || p.orderId || 'N/A'}
                        </td>
                        <td className="py-3.5 px-4 font-semibold">
                          {p.customerName || p.customerId || 'Customer'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]">
                            {p.paymentMethod || 'Cash'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {formatDateTime(p.paidAt || p.createdAt)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-emerald-600 dark:text-emerald-400 text-sm">
                          +{currencySymbol}{p.amount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* --- VIEW 3: ACTIVE ORDERS LIST (activeCard === 'active') --- */}
        {activeCard === 'active' && (
          <div>
            {paginatedList.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">No active orders currently processing.</div>
            ) : (
              <div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Order ID</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Order Date & Time</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Order Status (Dropdown)</th>
                        <th className="py-3 px-4">Payment</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                      {(paginatedList as Order[]).map((ord) => (
                        <tr key={ord._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-4 font-bold text-brand-600 dark:text-brand-400 whitespace-nowrap">
                            <button onClick={() => setSelectedOrder(ord)} className="hover:underline">
                              #{ord.orderNumber}
                            </button>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold">{ord.customerSnapshot?.name}</p>
                            <p className="text-[10px] text-slate-400">+91 {ord.customerSnapshot?.mobile}</p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                            {formatDateTime(ord.orderDate)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-extrabold text-slate-900 dark:text-white">{currencySymbol}{ord.totalAmount}</p>
                            {ord.remainingBalance > 0 && <p className="text-[10px] text-rose-500 font-semibold">Bal: {currencySymbol}{ord.remainingBalance}</p>}
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={ord.status}
                              onChange={(e) => handleQuickStatusUpdate(ord._id, e.target.value as OrderStatus)}
                              className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-brand-500"
                            >
                              {statusOptions.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={ord.paymentStatus} size="sm" />
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button onClick={() => handleWhatsAppShare(ord)} title="WhatsApp" className="p-2 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-colors">
                                <Smartphone className="w-4 h-4" />
                              </button>
                              <button onClick={() => { setSelectedOrder(ord); setShowInvoiceModal(true); }} title="Print" className="p-2 rounded-xl bg-brand-50 text-brand-600 hover:bg-brand-600 hover:text-white transition-colors">
                                <Printer className="w-4 h-4" />
                              </button>
                              <button onClick={() => setSelectedOrder(ord)} title="Edit" className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition-colors">
                                <Edit className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                  {(paginatedList as Order[]).map((ord) => (
                    <div key={ord._id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                        <button onClick={() => setSelectedOrder(ord)} className="font-black text-sm text-brand-600 dark:text-brand-400">
                          #{ord.orderNumber}
                        </button>
                        <StatusBadge status={ord.paymentStatus} size="sm" />
                      </div>
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-xs text-slate-900 dark:text-white">{ord.customerSnapshot?.name}</p>
                          <p className="text-[11px] text-slate-500">+91 {ord.customerSnapshot?.mobile}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-sm text-slate-900 dark:text-white">{currencySymbol}{ord.totalAmount}</p>
                          {ord.remainingBalance > 0 && <p className="text-[10px] text-rose-500 font-bold">Bal: {currencySymbol}{ord.remainingBalance}</p>}
                        </div>
                      </div>
                      <select
                        value={ord.status}
                        onChange={(e) => handleQuickStatusUpdate(ord._id, e.target.value as OrderStatus)}
                        className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {statusOptions.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <button onClick={() => handleWhatsAppShare(ord)} className="py-2 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1">
                          <Smartphone className="w-3.5 h-3.5" /> WhatsApp
                        </button>
                        <button onClick={() => { setSelectedOrder(ord); setShowInvoiceModal(true); }} className="py-2 rounded-xl bg-brand-50 text-brand-700 font-bold text-xs flex items-center justify-center gap-1">
                          <Printer className="w-3.5 h-3.5" /> Print
                        </button>
                        <button onClick={() => setSelectedOrder(ord)} className="py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center gap-1">
                          <Edit className="w-3.5 h-3.5" /> Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- VIEW 4: NEW CUSTOMERS LIST (activeCard === 'customers') --- */}
        {activeCard === 'customers' && (
          <div>
            {paginatedList.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">No new customers registered in selected filter range.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Customer Name</th>
                      <th className="py-3 px-4">Mobile</th>
                      <th className="py-3 px-4">Address</th>
                      <th className="py-3 px-4">Total Orders</th>
                      <th className="py-3 px-4">Total Spent</th>
                      <th className="py-3 px-4">Registered On</th>
                      <th className="py-3 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                    {(paginatedList as Customer[]).map((c) => (
                      <tr key={c._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                          {c.name}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                          +91 {c.mobile}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {c.address || 'N/A'}
                        </td>
                        <td className="py-3.5 px-4 font-semibold">
                          {c.totalOrders || 0} orders
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-emerald-600 dark:text-emerald-400">
                          {currencySymbol}{c.totalSpent || 0}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {formatDateTime(c.createdAt)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => navigate(`/orders/new?customer=${c._id}`)}
                            className="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs"
                          >
                            New POS Order
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* --- VIEW 5: OVERDUE & PENDING BALANCE ORDERS (activeCard === 'overdue') --- */}
        {activeCard === 'overdue' && (
          <div>
            {overdueViewMode === 'filter' ? (
              // TAB 1: Selected Period Overdue Orders Table (Filtered)
              <div>
                {paginatedList.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-xs font-semibold">
                    No pending due orders found in selected period. All orders are settled!
                  </div>
                ) : (
                  <div>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold border-b border-rose-100 dark:border-rose-900/60">
                          <tr>
                            <th className="py-3 px-4">Order ID</th>
                            <th className="py-3 px-4">Customer</th>
                            <th className="py-3 px-4">Order Date & Time</th>
                            <th className="py-3 px-4">Total Amount</th>
                            <th className="py-3 px-4">Pending Balance</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-center">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                          {(paginatedList as Order[]).map((ord) => (
                            <tr key={ord._id} className="hover:bg-rose-50/20 dark:hover:bg-rose-950/20">
                              <td className="py-3.5 px-4 font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                <button onClick={() => setSelectedOrder(ord)} className="hover:underline">
                                  #{ord.orderNumber}
                                </button>
                              </td>
                              <td className="py-3.5 px-4">
                                <p className="font-bold">{ord.customerSnapshot?.name}</p>
                                <p className="text-[10px] text-slate-400">+91 {ord.customerSnapshot?.mobile}</p>
                              </td>
                              <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                                {formatDateTime(ord.orderDate)}
                              </td>
                              <td className="py-3.5 px-4 font-bold">
                                {currencySymbol}{ord.totalAmount}
                              </td>
                              <td className="py-3.5 px-4 font-black text-rose-600 dark:text-rose-400 text-sm whitespace-nowrap">
                                {currencySymbol}{ord.remainingBalance}
                              </td>
                              <td className="py-3.5 px-4">
                                <StatusBadge status={ord.status} size="sm" />
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => {
                                      setSelectedOrder(ord);
                                      setShowPaymentModal(true);
                                    }}
                                    title="Collect Pending Payment"
                                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs"
                                  >
                                    Record Pay
                                  </button>

                                  <button onClick={() => handleWhatsAppShare(ord)} title="WhatsApp Reminder" className="p-2 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-colors">
                                    <Smartphone className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden space-y-3">
                      {(paginatedList as Order[]).map((ord) => (
                        <div key={ord._id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 shadow-sm space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                            <button onClick={() => setSelectedOrder(ord)} className="font-black text-sm text-rose-600 dark:text-rose-400">
                              #{ord.orderNumber}
                            </button>
                            <StatusBadge status={ord.status} size="sm" />
                          </div>
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-bold text-xs text-slate-900 dark:text-white">{ord.customerSnapshot?.name}</p>
                              <p className="text-[11px] text-slate-500">+91 {ord.customerSnapshot?.mobile}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-black text-sm text-rose-600 dark:text-rose-400">
                                Bal: {currencySymbol}{ord.remainingBalance}
                              </p>
                              <p className="text-[10px] text-slate-400">Total: {currencySymbol}{ord.totalAmount}</p>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                              onClick={() => {
                                setSelectedOrder(ord);
                                setShowPaymentModal(true);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-xs flex-1 text-center"
                            >
                              Record Pay
                            </button>

                            <button onClick={() => handleWhatsAppShare(ord)} className="py-1.5 px-3 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1">
                              <Smartphone className="w-3.5 h-3.5" /> WhatsApp
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              // TAB 2: All-Time Dues Grouped Month-by-Month (Unrestricted by Date Filters)
              <div className="space-y-4">
                {/* Top Action & Total Amount Bar */}
                <div className="flex items-center justify-between gap-3 pb-1">
                  {allTimePendingByMonth.length > 0 ? (
                    <button
                      onClick={toggleAllMonths}
                      className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      {expandedMonthKeys.length === allTimePendingByMonth.length ? 'Collapse All' : 'Expand All'}
                    </button>
                  ) : <div />}

                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-700 dark:text-slate-200 ml-auto">
                    <span className="text-slate-500 font-semibold">Total:</span>
                    <span className="text-sm sm:text-base font-black text-rose-600 dark:text-rose-400">
                      {currencySymbol}{(stats?.allTimePendingTotal ?? allTimePendingOrders.reduce((sum, o: any) => sum + Math.max(0, o.remainingBalance !== undefined ? Number(o.remainingBalance) : (Number(o.totalAmount || 0) - Number(o.advancePaid || 0))), 0)).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {allTimePendingByMonth.length === 0 ? (
                  <div className="text-center py-10 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-500 space-y-1">
                    <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">All Caught Up!</p>
                    <p className="text-xs">Zero outstanding customer dues across all historical months.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {allTimePendingByMonth.map((grp) => {
                      const isExpanded = expandedMonthKeys.includes(grp.monthKey);
                      return (
                        <div
                          key={grp.monthKey}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs transition-all"
                        >
                          {/* Accordion Month Header */}
                          <div
                            onClick={() => toggleMonthExpansion(grp.monthKey)}
                            className="p-3.5 sm:p-4 flex items-center justify-between cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/50 select-none transition-colors"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="p-2 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
                                <Calendar className="w-4 h-4" />
                              </div>
                              <div>
                                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                  <span>{grp.monthName}</span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    {grp.count} {grp.count === 1 ? 'order' : 'orders'}
                                  </span>
                                </h4>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="text-right">
                                <p className="text-xs sm:text-sm font-black text-rose-600 dark:text-rose-400">
                                  {currencySymbol}{grp.totalDue.toLocaleString('en-IN')}
                                </p>
                                <p className="text-[10px] text-slate-400 font-semibold">Pending Due</p>
                              </div>
                              <div className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </div>
                            </div>
                          </div>

                          {/* Accordion Month Orders List */}
                          {isExpanded && (() => {
                            const PAGE_SIZE = 5;
                            const totalPages = Math.ceil(grp.orders.length / PAGE_SIZE) || 1;
                            const curPage = Math.min(Math.max(1, monthPages[grp.monthKey] || 1), totalPages);
                            const pagedOrders = grp.orders.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE);

                            return (
                              <div
                                className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 p-2.5 sm:p-4 space-y-3"
                                onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
                                onTouchEnd={(e) => {
                                  if (touchStartX === null) return;
                                  const diff = touchStartX - e.changedTouches[0].clientX;
                                  if (Math.abs(diff) > 40) {
                                    if (diff > 0 && curPage < totalPages) {
                                      setMonthPages((p) => ({ ...p, [grp.monthKey]: curPage + 1 }));
                                    } else if (diff < 0 && curPage > 1) {
                                      setMonthPages((p) => ({ ...p, [grp.monthKey]: curPage - 1 }));
                                    }
                                  }
                                  setTouchStartX(null);
                                }}
                              >
                                {/* Fixed 5-Item Navigation Bar (when more than 5 orders) */}
                                {grp.orders.length > PAGE_SIZE && (
                                  <div className="flex flex-row items-center justify-between gap-2 px-1 text-xs">
                                    <div className="flex items-center gap-1.5 text-slate-500 font-medium text-[11px] sm:text-xs">
                                      <span className="font-bold text-slate-800 dark:text-slate-200">
                                        Showing {(curPage - 1) * PAGE_SIZE + 1} - {Math.min(grp.count, curPage * PAGE_SIZE)}
                                      </span>
                                      <span>of {grp.count} orders</span>


                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        disabled={curPage <= 1}
                                        onClick={() => setMonthPages((p) => ({ ...p, [grp.monthKey]: Math.max(1, curPage - 1) }))}
                                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center gap-0.5"
                                        title="Previous 5 orders"
                                      >
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                        <span className="hidden sm:inline">Prev</span>
                                      </button>
                                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-extrabold text-[11px] text-slate-700 dark:text-slate-300">
                                        {curPage} / {totalPages}
                                      </span>
                                      <button
                                        disabled={curPage >= totalPages}
                                        onClick={() => setMonthPages((p) => ({ ...p, [grp.monthKey]: Math.min(totalPages, curPage + 1) }))}
                                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center gap-0.5"
                                        title="Next 5 orders"
                                      >
                                        <span className="hidden sm:inline">Next</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Desktop Table: Fixed Container for 5 Data Items */}
                                <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                                      <tr>
                                        <th className="py-2.5 px-3">Order ID</th>
                                        <th className="py-2.5 px-3">Customer</th>
                                        <th className="py-2.5 px-3">Order Date & Time</th>
                                        <th className="py-2.5 px-3">Total Amount</th>
                                        <th className="py-2.5 px-3">Pending Balance</th>
                                        <th className="py-2.5 px-3">Status</th>
                                        <th className="py-2.5 px-3 text-center">Actions</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                                      {pagedOrders.map((ord: Order) => {
                                        const rem = ord.remainingBalance !== undefined
                                          ? Number(ord.remainingBalance)
                                          : Math.max(0, Number(ord.totalAmount || 0) - Number(ord.advancePaid || 0));
                                        return (
                                          <tr key={ord._id} className="hover:bg-rose-50/20 dark:hover:bg-rose-950/20 h-11">
                                            <td className="py-2.5 px-3 font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                              <button onClick={() => setSelectedOrder(ord)} className="hover:underline">
                                                #{ord.orderNumber}
                                              </button>
                                            </td>
                                            <td className="py-2.5 px-3">
                                              <p className="font-bold">{ord.customerSnapshot?.name}</p>
                                              <p className="text-[10px] text-slate-400">+91 {ord.customerSnapshot?.mobile}</p>
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                              {formatDateTime(ord.orderDate || ord.createdAt)}
                                            </td>
                                            <td className="py-2.5 px-3 font-bold">
                                              {currencySymbol}{ord.totalAmount}
                                            </td>
                                            <td className="py-2.5 px-3 font-black text-rose-600 dark:text-rose-400 text-sm whitespace-nowrap">
                                              {currencySymbol}{rem}
                                            </td>
                                            <td className="py-2.5 px-3">
                                              <StatusBadge status={ord.status} size="sm" />
                                            </td>
                                            <td className="py-2.5 px-3 text-center">
                                              <div className="flex items-center justify-center gap-1.5">
                                                <button
                                                  onClick={() => {
                                                    setSelectedOrder(ord);
                                                    setShowPaymentModal(true);
                                                  }}
                                                  title="Collect Pending Payment"
                                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs"
                                                >
                                                  Record Pay
                                                </button>
                                                <button
                                                  onClick={() => handleWhatsAppShare(ord)}
                                                  title="WhatsApp Reminder"
                                                  className="p-2 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-colors"
                                                >
                                                  <Smartphone className="w-4 h-4" />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>

                                {/* Mobile Cards: Fixed Container for 5 Data Items with Swipe */}
                                <div className="md:hidden space-y-2.5">
                                  {pagedOrders.map((ord: Order) => {
                                    const rem = ord.remainingBalance !== undefined
                                      ? Number(ord.remainingBalance)
                                      : Math.max(0, Number(ord.totalAmount || 0) - Number(ord.advancePaid || 0));
                                    return (
                                      <div
                                        key={ord._id}
                                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 shadow-2xs"
                                      >
                                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                                          <button onClick={() => setSelectedOrder(ord)} className="font-black text-xs text-rose-600 dark:text-rose-400">
                                            #{ord.orderNumber}
                                          </button>
                                          <StatusBadge status={ord.status} size="sm" />
                                        </div>
                                        <div className="flex justify-between items-start text-xs">
                                          <div>
                                            <p className="font-bold text-slate-900 dark:text-white">{ord.customerSnapshot?.name}</p>
                                            <p className="text-[10px] text-slate-400">+91 {ord.customerSnapshot?.mobile}</p>
                                          </div>
                                          <div className="text-right">
                                            <p className="font-black text-rose-600 dark:text-rose-400">
                                              Bal: {currencySymbol}{rem}
                                            </p>
                                            <p className="text-[10px] text-slate-400">Total: {currencySymbol}{ord.totalAmount}</p>
                                          </div>
                                        </div>
                                        <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                                          <button
                                            onClick={() => {
                                              setSelectedOrder(ord);
                                              setShowPaymentModal(true);
                                            }}
                                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-xs flex-1 text-center shadow-xs"
                                          >
                                            Record Pay
                                          </button>
                                          <button
                                            onClick={() => handleWhatsAppShare(ord)}
                                            className="py-1.5 px-3 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1"
                                          >
                                            <Smartphone className="w-3.5 h-3.5" /> WhatsApp
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                {/* Bottom Swipe / Dot Indicators for Mobile */}
                                {grp.orders.length > PAGE_SIZE && (
                                  <div className="flex items-center justify-center gap-1.5 pt-1">
                                    {Array.from({ length: Math.min(totalPages, 8) }).map((_, idx) => (
                                      <button
                                        key={idx}
                                        onClick={() => setMonthPages((p) => ({ ...p, [grp.monthKey]: idx + 1 }))}
                                        className={`h-1.5 rounded-full transition-all ${
                                          curPage === idx + 1
                                            ? 'w-5 bg-rose-600 dark:bg-rose-400'
                                            : 'w-1.5 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
                                        }`}
                                        title={`Page ${idx + 1}`}
                                      />
                                    ))}
                                    {totalPages > 8 && (
                                      <span className="text-[9px] text-slate-400 font-bold">+{totalPages - 8}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* DASHBOARD LIMIT & PAGINATION CONTROLS BAR */}
        {totalDashRecords > 0 && !(activeCard === 'overdue' && overdueViewMode === 'all_months') && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-xs rounded-b-2xl">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-semibold">Rows per page:</span>
              <select
                value={dashLimit}
                onChange={(e) => {
                  setDashLimit(Number(e.target.value));
                  setDashPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none font-bold"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-slate-500 font-medium ml-2">
                Showing {Math.min(totalDashRecords, (dashPage - 1) * dashLimit + 1)} - {Math.min(totalDashRecords, dashPage * dashLimit)} of {totalDashRecords} entries
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={dashPage <= 1}
                onClick={() => setDashPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <span className="px-2 font-bold text-slate-700 dark:text-slate-300">
                Page {dashPage} of {totalDashPages}
              </span>
              <button
                disabled={dashPage >= totalDashPages}
                onClick={() => setDashPage((p) => Math.min(totalDashPages, p + 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </>
    )}
  </div>

      {/* Modals */}
      {selectedOrder && !showInvoiceModal && !showPaymentModal && (
        <OrderDetailModal
          order={selectedOrder}
          setting={setting}
          onClose={() => setSelectedOrder(null)}
          onUpdateStatus={async (newSt) => {
            await handleQuickStatusUpdate(selectedOrder._id, newSt);
            setSelectedOrder((prev) => (prev ? { ...prev, status: newSt } : null));
          }}
          onRecordPayment={() => setShowPaymentModal(true)}
          onOpenInvoice={() => setShowInvoiceModal(true)}
        />
      )}

      {showPaymentModal && selectedOrder && (
        <PaymentModal
          order={selectedOrder}
          setting={setting}
          onClose={() => setShowPaymentModal(false)}
          onSuccess={async (paymentData) => {
            try {
              await recordOrderPaymentApi(selectedOrder._id, paymentData);
              setShowPaymentModal(false);
              loadData();
              setSelectedOrder(null);
            } catch (err: any) {
              alert(err.message || 'Failed to record payment');
            }
          }}
        />
      )}

      {showInvoiceModal && selectedOrder && (
        <InvoiceView
          order={selectedOrder}
          setting={setting}
          onClose={() => setShowInvoiceModal(false)}
        />
      )}
    </div>
  );
};
