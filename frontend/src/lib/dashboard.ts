import { api } from "./api";
import type { DashboardData } from "@/types/api";

/** `GET /api/v1/dashboard/` */
export const getDashboard = () => api<DashboardData>("dashboard");
