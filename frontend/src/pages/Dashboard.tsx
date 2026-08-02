import React, { useEffect, useState } from 'react';
import axios from 'axios';
import ReactECharts from 'echarts-for-react';
import { 
  Calendar, 
  CalendarCheck, 
  CalendarClock, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  Heart,
  Sparkles,
  Bot
} from 'lucide-react';
import { format } from 'date-fns';

interface StatsType {
  kpis: {
    pmToday: number;
    pmThisWeek: number;
    pmThisMonth: number;
    completed: number;
    overdue: number;
    waitingApproval: number;
    assetHealth: number;
  };
  charts: {
    monthlyPM: Array<{ month: string; scheduled: number; completed: number }>;
    pmCompletionRate: number;
    pmByAssetType: Array<{ category: string; count: number }>;
    topProblemAssets: Array<{ id: string; code: string; name: string; status: string; failures: number }>;
  };
  upcomingPMs: Array<{
    id: string;
    title: string;
    dueDate: string;
    status: string;
    asset: { code: string; name: string; location: string };
    technician?: { name: string };
  }>;
}

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<StatsType | null>(null);
  const [insights, setInsights] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isInsightsLoading, setIsInsightsLoading] = useState(false);

  useEffect(() => {
    fetchStats();
    fetchInsights();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await axios.get('/api/reports/stats');
      setStats(res.data);
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchInsights = async () => {
    setIsInsightsLoading(true);
    try {
      const res = await axios.get('/api/ai/dashboard-insights');
      setInsights(res.data.insights || []);
    } catch (err) {
      console.error('Error fetching AI insights:', err);
    } finally {
      setIsInsightsLoading(false);
    }
  };

  if (isLoading || !stats) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 bg-zinc-200 dark:bg-zinc-800 rounded-xl animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  const { kpis, charts, upcomingPMs } = stats;

  // CHART 1: Monthly PM (Bar chart)
  const getMonthlyPMOption = () => {
    const months = charts.monthlyPM.map(item => item.month);
    const scheduled = charts.monthlyPM.map(item => item.scheduled);
    const completed = charts.monthlyPM.map(item => item.completed);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' }
      },
      legend: {
        top: '0%',
        right: '5%',
        data: ['Scheduled', 'Completed'],
        textStyle: { color: 'hsl(var(--foreground))' }
      },
      grid: { top: '15%', left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        data: months,
        axisLabel: { color: 'hsl(var(--foreground))' }
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: 'hsl(var(--foreground))' }
      },
      series: [
        {
          name: 'Scheduled',
          type: 'bar',
          data: scheduled,
          itemStyle: { color: '#3b82f6' }
        },
        {
          name: 'Completed',
          type: 'bar',
          data: completed,
          itemStyle: { color: '#10b981' }
        }
      ]
    };
  };

  // CHART 2: PM by Asset Type (Pie chart)
  const getAssetTypeOption = () => {
    const data = charts.pmByAssetType.map(item => ({
      name: item.category,
      value: item.count
    }));

    return {
      tooltip: { trigger: 'item' },
      legend: {
        top: 'bottom',
        textStyle: { color: 'hsl(var(--foreground))' }
      },
      series: [
        {
          name: 'Asset Count',
          type: 'pie',
          radius: ['40%', '70%'],
          avoidLabelOverlap: false,
          itemStyle: { borderRadius: 8 },
          label: { show: false },
          emphasis: {
            label: {
              show: true,
              fontSize: '12',
              fontWeight: 'bold'
            }
          },
          labelLine: { show: false },
          data
        }
      ]
    };
  };

  const kpiCards = [
    { label: 'PM Today', value: kpis.pmToday, icon: Calendar, color: 'text-blue-500 bg-blue-100 dark:bg-blue-900/30' },
    { label: 'PM This Week', value: kpis.pmThisWeek, icon: CalendarClock, color: 'text-indigo-500 bg-indigo-100 dark:bg-indigo-900/30' },
    { label: 'PM This Month', value: kpis.pmThisMonth, icon: CalendarCheck, color: 'text-purple-500 bg-purple-100 dark:bg-purple-900/30' },
    { label: 'Completed PMs', value: kpis.completed, icon: CheckCircle, color: 'text-emerald-500 bg-emerald-100 dark:bg-emerald-900/30' },
    { label: 'Overdue PMs', value: kpis.overdue, icon: AlertTriangle, color: kpis.overdue > 0 ? 'text-rose-500 bg-rose-100 dark:bg-rose-900/30' : 'text-zinc-500 bg-zinc-100 dark:bg-zinc-900/30' },
    { label: 'Waiting Approval', value: kpis.waitingApproval, icon: Clock, color: 'text-amber-500 bg-amber-100 dark:bg-amber-900/30' },
    { label: 'Asset Health', value: `${kpis.assetHealth}%`, icon: Heart, color: 'text-teal-500 bg-teal-100 dark:bg-teal-900/30' },
  ];

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Dashboard Overview</h1>
          <p className="text-sm text-muted-foreground">Monitor factory operations, asset health, and upcoming routines.</p>
        </div>
        <button 
          onClick={fetchStats}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card text-xs hover:bg-secondary transition-colors"
        >
          Refresh Data
        </button>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((card, i) => (
          <div key={i} className="bg-card border border-border p-5 rounded-xl shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
            <div className={`p-3 rounded-xl ${card.color}`}>
              <card.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">{card.label}</p>
              <h3 className="text-2xl font-bold tracking-tight mt-0.5">{card.value}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* AI Assistant Core Insights Panel */}
      <div className="bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 border border-primary/25 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-primary text-primary-foreground">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">MaintAI Realtime Analytics Insights</h3>
              <p className="text-[10px] text-muted-foreground">Gemini generated operational intelligence suggestions.</p>
            </div>
          </div>
          <button 
            onClick={fetchInsights}
            disabled={isInsightsLoading}
            className="text-xs text-primary font-semibold hover:underline flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" /> Re-analyze
          </button>
        </div>

        {isInsightsLoading ? (
          <div className="space-y-2 py-2">
            <div className="h-4 bg-primary/10 rounded animate-pulse w-3/4"></div>
            <div className="h-4 bg-primary/10 rounded animate-pulse w-2/3"></div>
          </div>
        ) : (
          <ul className="space-y-2">
            {insights.map((insight, idx) => (
              <li key={idx} className="text-xs text-foreground/90 flex items-start gap-2">
                <span className="text-primary mt-0.5">•</span>
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Main Splits Row: Charts & Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Monthly PM */}
        <div className="bg-card border border-border p-5 rounded-xl shadow-sm lg:col-span-2">
          <h3 className="text-sm font-bold mb-4 tracking-tight">Monthly PM Distribution</h3>
          <div className="h-80">
            <ReactECharts option={getMonthlyPMOption()} style={{ height: '100%' }} />
          </div>
        </div>

        {/* Chart 2: PM by Asset Category */}
        <div className="bg-card border border-border p-5 rounded-xl shadow-sm">
          <h3 className="text-sm font-bold mb-4 tracking-tight">Assets Category Distribution</h3>
          <div className="h-80 flex items-center justify-center">
            <ReactECharts option={getAssetTypeOption()} style={{ height: '100%', width: '100%' }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table list: Upcoming tasks */}
        <div className="bg-card border border-border rounded-xl shadow-sm p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold tracking-tight">Upcoming Routine Maintenance</h3>
            <span className="text-xs text-muted-foreground">{upcomingPMs.length} upcoming tasks</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2.5 font-semibold">Routine</th>
                  <th className="py-2.5 font-semibold">Asset Code</th>
                  <th className="py-2.5 font-semibold">Location</th>
                  <th className="py-2.5 font-semibold">Due Date</th>
                  <th className="py-2.5 font-semibold">Assigned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {upcomingPMs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-muted-foreground">No upcoming schedules found. Trigger manual generation.</td>
                  </tr>
                ) : (
                  upcomingPMs.map((pm) => (
                    <tr key={pm.id} className="hover:bg-secondary/40 transition-colors">
                      <td className="py-3 font-medium text-foreground">{pm.title}</td>
                      <td className="py-3 font-mono text-muted-foreground">{pm.asset.code}</td>
                      <td className="py-3 text-muted-foreground">{pm.asset.location}</td>
                      <td className="py-3 font-medium">{format(new Date(pm.dueDate), 'MMM dd, yyyy')}</td>
                      <td className="py-3 text-muted-foreground">{pm.technician?.name || 'Unassigned'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* List: Top problem assets */}
        <div className="bg-card border border-border rounded-xl shadow-sm p-5">
          <h3 className="text-sm font-bold mb-4 tracking-tight">Top Problem Assets</h3>
          <div className="space-y-3">
            {charts.topProblemAssets.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No breakdowns reported. Overall plant health is perfect.</p>
            ) : (
              charts.topProblemAssets.map((asset) => (
                <div key={asset.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 border border-border">
                  <div>
                    <h4 className="text-xs font-semibold text-foreground">{asset.name}</h4>
                    <span className="text-[10px] text-muted-foreground font-mono uppercase tracking-wider">{asset.code}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-rose-500">{asset.failures} issues</span>
                    <p className="text-[10px] text-muted-foreground capitalize mt-0.5">{asset.status.toLowerCase().replace('_', ' ')}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
export default Dashboard;
