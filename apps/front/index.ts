/** The public address. Everything is passed to the site as it came, so accounts, games and keys stay in one place. */
export default { fetch: (req: Request, env: { SITE: { fetch(r: Request): Promise<Response> } }) => env.SITE.fetch(req) };
