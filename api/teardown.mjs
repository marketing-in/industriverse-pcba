// The Teardown line's API on Vercel: the Lab's Express app in server/teardown, handed the
// /api/<path> it answers to (see teardownApi.mjs and the rewrite in vercel.json).
import app from '../server/teardown/index.mjs';
import {teardownUrl} from '../teardownApi.mjs';

export default function handler(req,res){req.url=teardownUrl(req.url);return app(req,res)}
