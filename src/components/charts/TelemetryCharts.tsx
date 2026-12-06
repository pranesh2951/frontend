import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MetricPoint } from '@/types/sentinel';

interface BaseChartProps {
  data: MetricPoint[];
  height?: number;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#0c1220',
  border: '1px solid #2c3f66',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#e6edf7',
};

export const UtilizationAreaChart: React.FC<
  BaseChartProps & { dataKey: 'cpuPercent' | 'memoryPercent'; label: string; color: string }
> = ({ data, dataKey, label, color, height = 210 }) => {
  const gradId = `grad-${dataKey}`;
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.32} />
              <stop offset="95%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#1e2c48" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#5d6f8e"
            tick={{ fontSize: 11, fill: '#8ea0bc' }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            stroke="#5d6f8e"
            tick={{ fontSize: 11, fill: '#8ea0bc' }}
            tickLine={false}
            axisLine={false}
            unit="%"
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(val: number) => [`${val.toFixed(1)}%`, label]}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const LatencyTrendChart: React.FC<BaseChartProps> = ({ data, height = 210 }) => (
  <div style={{ height }} className="w-full">
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
        <CartesianGrid stroke="#1e2c48" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="label"
          stroke="#5d6f8e"
          tick={{ fontSize: 11, fill: '#8ea0bc' }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="#5d6f8e"
          tick={{ fontSize: 11, fill: '#8ea0bc' }}
          tickLine={false}
          axisLine={false}
          unit="ms"
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(val: number) => [`${Math.round(val)} ms`, 'p95 Latency']}
        />
        <Line
          type="monotone"
          dataKey="latencyMs"
          stroke="#06b6d4"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, fill: '#06b6d4' }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  </div>
);

export const ErrorRateChart: React.FC<BaseChartProps> = ({ data, height = 210 }) => (
  <div style={{ height }} className="w-full">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
        <defs>
          <linearGradient id="grad-error" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.35} />
            <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#1e2c48" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="label"
          stroke="#5d6f8e"
          tick={{ fontSize: 11, fill: '#8ea0bc' }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="#5d6f8e"
          tick={{ fontSize: 11, fill: '#8ea0bc' }}
          tickLine={false}
          axisLine={false}
          unit="%"
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(val: number) => [`${val.toFixed(2)}%`, 'Error Rate']}
        />
        <Area
          type="monotone"
          dataKey="errorRatePercent"
          stroke="#ef4444"
          strokeWidth={2}
          fill="url(#grad-error)"
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);

export const IncidentFrequencyChart: React.FC<BaseChartProps> = ({ data, height = 210 }) => (
  <div style={{ height }} className="w-full">
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="#1e2c48" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="label"
          stroke="#5d6f8e"
          tick={{ fontSize: 11, fill: '#8ea0bc' }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          allowDecimals={false}
          stroke="#5d6f8e"
          tick={{ fontSize: 11, fill: '#8ea0bc' }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(val: number) => [val, 'Anomalous Windows']}
        />
        <Bar
          dataKey="incidentCount"
          fill="#8b5cf6"
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  </div>
);
