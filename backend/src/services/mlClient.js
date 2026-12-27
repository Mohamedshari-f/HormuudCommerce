import axios from 'axios';
import { env } from '../config/env.js';

const client = axios.create({
  baseURL: env.mlServiceUrl,
  timeout: env.mlServiceTimeout,
  headers: { 'X-Internal-Api-Key': env.internalApiKey },
});

export async function mlRequest(path, { method = 'get', data, params } = {}) {
  const response = await client.request({ url: path, method, data, params });
  return response.data;
}

export async function mlHealth() {
  try {
    const data = await mlRequest('/health');
    return { available: true, ...data };
  } catch (err) {
    return { available: false, error: err.message };
  }
}
