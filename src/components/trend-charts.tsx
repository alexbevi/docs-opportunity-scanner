"use client";

import { CSSProperties } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart
} from "recharts";

interface TrendPoint {
  label: string;
  mongoMentions: number;
  competitorMentions: number;
  coverageRate: number;
}

interface ClassificationPoint {
  label: string;
  exclusive: number;
  comparative: number;
  absent: number;
}

const chartContainerStyle: CSSProperties = {
  width: "100%",
  minWidth: 0,
  height: 260,
  minHeight: 260
};

export function MentionTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div style={chartContainerStyle}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Line dataKey="mongoMentions" stroke="var(--chart-1)" name="MongoDB" strokeWidth={2} dot={false} />
          <Line
            dataKey="competitorMentions"
            stroke="var(--chart-2)"
            name="Competitors"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CoverageTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div style={chartContainerStyle}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
        <AreaChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" />
          <YAxis domain={[0, 1]} />
          <Tooltip formatter={(value) => `${(Number(value) * 100).toFixed(1)}%`} />
          <Legend />
          <Area
            type="monotone"
            dataKey="coverageRate"
            stroke="var(--chart-3)"
            fill="var(--chart-3)"
            fillOpacity={0.3}
            name="Mongo Coverage"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClassificationTrendChart({ data }: { data: ClassificationPoint[] }) {
  return (
    <div style={chartContainerStyle}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
        <AreaChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Area dataKey="exclusive" stackId="a" stroke="#2f7a55" fill="#2f7a55" fillOpacity={0.5} />
          <Area dataKey="comparative" stackId="a" stroke="#d59b2d" fill="#d59b2d" fillOpacity={0.55} />
          <Area dataKey="absent" stackId="a" stroke="#86948d" fill="#86948d" fillOpacity={0.5} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
