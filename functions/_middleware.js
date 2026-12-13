/* Runs in front of every request to the site. See _lib.js. */
import { gate } from './_lib.js';
export async function onRequest(context) { return gate(context); }
