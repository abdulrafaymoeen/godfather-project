"use client";

import { useEffect, useState } from "react";
import { DollarSign, TrendingUp, PiggyBank, Activity } from "lucide-react";
import { motion } from "framer-motion";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  Cell,
} from "recharts";
import { useCostStore } from "../stores/costStore";
import { getDailyCost, getCostTracker } from "../lib/api";

interface DailyCost {
  date: string;
  cost_usd: number;
}

interface CostTracker {
  daily_budget_usd: number;
  daily_spend_usd: number;
  monthly_budget_usd: number;
  monthly_spend_usd: number;
  current_month: string;
}

export default function CostDashboard() {
  const totalCost = useCostStore((s) => s.totalCost);
  const byAgent = useCostStore((s) => s.byAgent);
  const [daily, setDaily] = useState<DailyCost[]>([]);
  const [tracker, setTracker] = useState<CostTracker | null>(null);

  useEffect(() => {
    Promise.all([getDailyCost(7), getCostTracker()])
      .then(([d, t]) => {
        setDaily(d || []);
        setTracker(t || null);
      })
      .catch(console.error);
  }, []);

  const budget = tracker?.daily_budget_usd || 10;
  const used = tracker?.daily_spend_usd || totalCost;
  const pct = Math.min((used / budget) * 100, 100);

  const agentData = byAgent.map((a) => ({
    name: a.agent_id.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
    cost: a.cost || 0,
    calls: a.calls || 0,
  }));

  const colors = ["#f59e0b", "#3b82f6", "#10b981", "#a855f7", "#ef4444", "#ec4899"];

  return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-zinc-900 border border-zinc-800 rounded-lg p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <DollarSign className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Total Cost</span>
          </div>
          <div className="text-3xl font-bold text-amber-500 font-mono">${totalCost.toFixed(2)}</div>
          <div className="text-xs text-zinc-500 mt-1">Lifetime spend</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-zinc-900 border border-zinc-800 rounded-lg p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <PiggyBank className="w-4 h-4 text-emerald-500" />
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Budget</span>
          </div>
          <div className="text-3xl font-bold text-emerald-500 font-mono">${budget.toFixed(2)}</div>
          <div className="text-xs text-zinc-500 mt-1">Daily limit</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-zinc-900 border border-zinc-800 rounded-lg p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Remaining</span>
          </div>
          <div className="text-3xl font-bold text-blue-500 font-mono">${Math.max(0, budget - used).toFixed(2)}</div>
          <div className="text-xs text-zinc-500 mt-1">Left today</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-zinc-900 border border-zinc-800 rounded-lg p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-purple-500" />
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Utilization</span>
          </div>
          <div className="text-3xl font-bold text-purple-500 font-mono">{pct.toFixed(1)}%</div>
          <div className="w-full bg-zinc-800 rounded-full h-1.5 mt-2">
            <div
              className={`h-1.5 rounded-full transition-all ${pct > 80 ? "bg-red-500" : pct > 50 ? "bg-amber-500" : "bg-emerald-500"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <h3 className="text-sm font-bold text-zinc-400 mb-4 uppercase tracking-wider">Cost by Agent</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={agentData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="name" tick={{ fill: "#71717a", fontSize: 10 }} axisLine={{ stroke: "#27272a" }} />
              <YAxis tick={{ fill: "#71717a", fontSize: 10 }} axisLine={{ stroke: "#27272a" }} tickFormatter={(v) => `$${v}`} />
              <Tooltip
                contentStyle={{ backgroundColor: "#18181b", border: "1px solid #27272a", borderRadius: 6, fontSize: 12 }}
                itemStyle={{ color: "#e4e4e7" }}
                formatter={(value: number) => [`$${value.toFixed(2)}`, "Cost"]}
              />
              <Bar dataKey="cost" radius={[4, 4, 0, 0]}>
                {agentData.map((_, i) => (
                  <Cell key={i} fill={colors[i % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <h3 className="text-sm font-bold text-zinc-400 mb-4 uppercase tracking-wider">Daily Spend</h3>
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={daily} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <defs>
                <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="date" tick={{ fill: "#71717a", fontSize: 10 }} axisLine={{ stroke: "#27272a" }} />
              <YAxis tick={{ fill: "#71717a", fontSize: 10 }} axisLine={{ stroke: "#27272a" }} tickFormatter={(v) => `$${v}`} />
              <Tooltip
                contentStyle={{ backgroundColor: "#18181b", border: "1px solid #27272a", borderRadius: 6, fontSize: 12 }}
                itemStyle={{ color: "#e4e4e7" }}
                formatter={(value: number) => [`$${value.toFixed(2)}`, "Cost"]}
              />
              <Area type="monotone" dataKey="cost_usd" stroke="#f59e0b" fill="url(#costGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
        <h3 className="text-sm font-bold text-zinc-400 mb-4 uppercase tracking-wider">Agent Breakdown</h3>
        <div className="grid grid-cols-3 gap-3">
          {byAgent.map((agent, i) => (
            <div key={agent.agent_id} className="bg-zinc-950 rounded-lg p-4 border border-zinc-800">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-zinc-300">{agent.agent_id}</span>
                <span className="text-sm font-bold text-amber-500 font-mono">${(agent.cost || 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs text-zinc-500 mb-2">
                <span>{agent.calls || 0} calls</span>
                <span>{agent.calls ? `$${((agent.cost || 0) / agent.calls).toFixed(3)}/call` : "$0.000/call"}</span>
              </div>
              <div className="w-full bg-zinc-800 rounded-full h-1">
                <div
                  className="h-1 rounded-full transition-all"
                  style={{
                    width: `${totalCost > 0 ? ((agent.cost || 0) / totalCost) * 100 : 0}%`,
                    backgroundColor: colors[i % colors.length],
                  }}
                />
              </div>
            </div>
          ))}
          {byAgent.length === 0 && (
            <div className="col-span-3 text-center text-zinc-600 py-8">No cost data yet. Start a mission to see costs.</div>
          )}
        </div>
      </div>
    </div>
  );
}
