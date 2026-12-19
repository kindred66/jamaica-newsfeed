export interface OrgBrand {
  short: string;
  domain: string;
  localLogo?: string;
}

const ORG_BRANDS: Record<string, OrgBrand> = {
  jis: { short: 'JIS', domain: 'jis.gov.jm' },
  'jis-yt': { short: 'JIS', domain: 'jis.gov.jm' },
  nationwide: { short: 'Nationwide', domain: 'nationwideradiojm.com' },
  'nationwide-yt': { short: 'Nationwide', domain: 'nationwideradiojm.com' },
  cvm: { short: 'CVM TV', domain: 'cvmtv.com' },
  'cvm-yt': { short: 'CVM TV', domain: 'cvmtv.com' },
  tvj: { short: 'TVJ', domain: 'televisionjamaica.com' },
  'tvj-yt': { short: 'TVJ', domain: 'televisionjamaica.com' },
  observer: { short: 'Observer', domain: 'jamaicaobserver.com' },
  'observer-ent': { short: 'Observer', domain: 'jamaicaobserver.com' },
  'observer-yt': { short: 'Observer', domain: 'jamaicaobserver.com' },
  'gleaner-yt': { short: 'Gleaner', domain: 'jamaica-gleaner.com' },
  'gleaner-ent': { short: 'Jamaica Gleaner', domain: 'jamaica-gleaner.com' },
  'jamaica-star': { short: 'Jamaica Star', domain: 'jamaica-star.com' },
  'western-mirror': { short: 'Western Mirror', domain: 'westernmirror.com' },
  opm: { short: 'OPM', domain: 'opm.gov.jm' },
  mofps: { short: 'MOFPS', domain: 'mof.gov.jm' },
  mot: { short: 'MOT', domain: 'mot.gov.jm', localLogo: '/logos/mot.png' },
  mohw: { short: 'MOHW', domain: 'moh.gov.jm', localLogo: '/logos/mohw.png' },
  moey: { short: 'MOEY', domain: 'moey.gov.jm' },
  mns: { short: 'MNS', domain: 'mns.gov.jm' },
  moj: { short: 'MOJ', domain: 'moj.gov.jm' },
  mfaft: { short: 'MFAFT', domain: 'mfaft.gov.jm' },
  moa: { short: 'MOA', domain: 'moa.gov.jm' },
  megjc: { short: 'MEGJC', domain: 'megjc.gov.jm' },
  msett: { short: 'MSETT', domain: 'msett.gov.jm' },
  miic: { short: 'MIIC', domain: 'miic.gov.jm' },
  mlss: { short: 'MLSS', domain: 'mlss.gov.jm' },
  mlgcd: { short: 'MLGCD', domain: 'localgovjamaica.gov.jm' },
  mlca: { short: 'MLCA', domain: 'mlca.gov.jm' },
  taj: { short: 'TAJ', domain: 'jamaicatax.gov.jm' },
  nht: { short: 'NHT', domain: 'nht.gov.jm' },
  boj: { short: 'BOJ', domain: 'boj.org.jm' },
  jca: { short: 'JCA', domain: 'jacustoms.gov.jm' },
  nwc: { short: 'NWC', domain: 'nwcjamaica.com' },
  nwa: { short: 'NWA', domain: 'nwa.gov.jm' },
  odpem: { short: 'ODPEM', domain: 'odpem.org.jm' },
  metservice: { short: 'Met Service', domain: 'metservice.gov.jm' },
  jcf: { short: 'JCF', domain: 'jcf.gov.jm' },
  'jcf-missing': { short: 'JCF', domain: 'jcf.gov.jm' },
  jtb: { short: 'JTB', domain: 'jtbonline.org', localLogo: '/logos/jtb.png' },
  nla: { short: 'NLA', domain: 'nla.gov.jm' },
  slb: { short: 'SLB', domain: 'slbja.com' },
  'heart-nsta': { short: 'HEART/NSTA', domain: 'heart-nsta.org' },
  nhf: { short: 'NHF', domain: 'nhf.org.jm' },
  localauthorities: { short: 'Local Gov', domain: 'localauthorities.gov.jm' },
  govjm: { short: 'GOV.JM', domain: 'gov.jm' },
};

export function getOrgLogo(
  sourceSlug?: string,
  articleUrl?: string,
  sourceName?: string,
): { logoUrl: string | null; shortLabel: string; isFullLogo: boolean } {
  const slug = sourceSlug ?? '';
  const mapped = ORG_BRANDS[slug];
  if (mapped) {
    return {
      logoUrl:
        mapped.localLogo ??
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(mapped.domain)}&sz=128`,
      shortLabel: mapped.short,
      isFullLogo: Boolean(mapped.localLogo),
    };
  }

  let domain: string | null = null;
  if (articleUrl) {
    try {
      domain = new URL(articleUrl).hostname;
    } catch {
      domain = null;
    }
  }

  return {
    logoUrl: domain
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
      : null,
    shortLabel: sourceName || 'JA News',
    isFullLogo: false,
  };
}
