import { getConfiguredCorsOrigins, isAllowedCorsOrigin } from './main';

describe('API CORS origins', () => {
  afterEach(() => {
    delete process.env.CORS_ORIGINS;
  });

  it('allows the treasuryline production frontend by default', () => {
    const origins = getConfiguredCorsOrigins();

    expect(origins).toContain('https://treasuryline.sru.ac.th');
    expect(
      isAllowedCorsOrigin('https://treasuryline.sru.ac.th', origins),
    ).toBe(true);
  });

  it('allows the treasuryline production frontend when configured from env', () => {
    process.env.CORS_ORIGINS =
      'http://localhost:5173,http://localhost:4173,https://line-oa-bot-nu.vercel.app,https://treasuryline.sru.ac.th,https://lineoa.ngrok.dev';

    const origins = getConfiguredCorsOrigins();

    expect(
      isAllowedCorsOrigin('https://treasuryline.sru.ac.th', origins),
    ).toBe(true);
  });
});
