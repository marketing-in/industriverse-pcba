// Dates as people read them on this site: "9 Dec 2026" from an ISO day (YYYY-MM-DD).
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const formatDate=iso=>{const [y,m,d]=String(iso||'').split('-').map(Number);if(!y||!m||!d)return 'Not available';return `${d} ${MONTHS[m-1]} ${y}`};
