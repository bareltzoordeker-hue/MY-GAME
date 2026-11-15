// The 30 ministries are grouped under 16 core ministries. The core ministry owns the budget line, the public service and the field of
// expertise; the smaller ministries belong to it: they share its budget line and its service, and their minister's expertise counts in its field.
// (Finance, foreign, justice and economy have no national budget line of their own: their budget moves as a ministry-level shift.)

export const CORE_OF: Record<string, string> = {
  defense: 'defense', intelligence: 'defense',
  national_security: 'national_security',
  interior: 'interior', religious: 'interior', jerusalem: 'interior', aliyah: 'interior', settlement: 'interior',
  health: 'health', education: 'education', transport: 'transport', housing: 'housing',
  energy: 'energy', environment: 'energy', negev_galilee: 'energy',
  welfare: 'welfare', labor: 'welfare', social_equality: 'welfare',
  agriculture: 'agriculture',
  culture: 'culture', heritage: 'culture', tourism: 'culture', communications: 'culture',
  science: 'science',
  foreign: 'foreign', regional: 'foreign', diaspora: 'foreign',
  finance: 'finance', justice: 'justice', economy: 'economy',
};

export const CORE_IDS = [...new Set(Object.values(CORE_OF))];
export const coreId = (ministryId: string): string => CORE_OF[ministryId] ?? ministryId;
