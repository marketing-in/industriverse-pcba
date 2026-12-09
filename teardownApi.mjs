// The Teardown line's API path on Vercel. vercel.json rewrites /teardown/api/<path> to the api/teardown.mjs
// function with the original path in __path (a rewritten function is not guaranteed to see the URL the
// browser asked for); the Lab's Express app answers to /api/<path>.
export function teardownUrl(raw){
 const url=new URL(raw||'/','http://localhost'),path=url.searchParams.get('__path');
 if(path==null)return raw;
 url.searchParams.delete('__path');
 return '/api/'+path.replace(/^\/+/,'')+url.search}
