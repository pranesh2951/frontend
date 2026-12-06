import { apiClient, executeApiRequest } from '@/api/client';
import { Container, HostHealth, Service } from '@/types/sentinel';

/**
 * Fetches live read-only host VM capacity and DB status from `/infrastructure/host`.
 */
export function fetchHostHealth(): Promise<HostHealth> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<HostHealth>('/infrastructure/host');
    return res.data;
  });
}

/**
 * Fetches all monitored microservices from `/services`.
 */
export function fetchServices(): Promise<Service[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<Service[]>('/services');
    return res.data;
  });
}

/**
 * Fetches a single service by ID from `/services/:serviceId`.
 */
export function fetchServiceById(serviceId: string): Promise<Service> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<Service>(`/services/${encodeURIComponent(serviceId)}`);
    return res.data;
  });
}

/**
 * Fetches Docker container telemetry from `/infrastructure/containers`.
 */
export function fetchContainers(): Promise<Container[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<Container[]>('/infrastructure/containers');
    return res.data;
  });
}
