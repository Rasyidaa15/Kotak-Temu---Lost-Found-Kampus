import { client } from './client.js';

export function createLostReport(formData) {
  return client
    .post('/lost-reports', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data);
}

export function listMyLostReports(params) {
  return client.get('/lost-reports/mine', { params }).then((r) => r.data);
}

export function getLostReport(id) {
  return client.get(`/lost-reports/${id}`).then((r) => r.data);
}

export function getLostReportMatches(id) {
  return client.get(`/lost-reports/${id}/matches`).then((r) => r.data);
}

export function updateLostReportStatus(id, status) {
  return client.patch(`/lost-reports/${id}/status`, { status }).then((r) => r.data);
}

export function listAllLostReports(params) {
  return client.get('/lost-reports/all', { params }).then((r) => r.data);
}
