const protocolLabels = {
  ssh: 'SSH', rdp: 'RDP', database: 'Database', sql: 'Database', mysql: 'Database',
  mongodb: 'Database', postgresql: 'Database', mssql: 'Database', oracle: 'Database',
  web: 'Web', http: 'Web', https: 'Web', api: 'API', cloud: 'Cloud',
};

export function protocolLabel(value) {
  const key = value?.toLowerCase();
  return Object.hasOwn(protocolLabels, key) ? protocolLabels[key] : value;
}
export const protocolCategories = ['SSH', 'RDP', 'Database', 'Web', 'API', 'Cloud'];

