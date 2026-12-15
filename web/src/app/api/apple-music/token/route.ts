import { NextRequest, NextResponse } from 'next/server';
import { importPKCS8, SignJWT } from 'jose';

// In-memory cache for developer token to avoid signing on every request
let cachedDeveloperToken: string | null = null;
let cachedExpiresAt = 0; // timestamp in ms

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

function isAllowedOrigin(req: NextRequest): boolean {
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') return false;
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return true;
}

export async function GET(req: NextRequest) {
  if (!isAllowedOrigin(req)) {
    return NextResponse.json(
      { configured: false, error: 'Forbidden origin' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const teamId = process.env.APPLE_TEAM_ID;
  const keyId = process.env.APPLE_KEY_ID;
  const rawPrivateKey = process.env.APPLE_PRIVATE_KEY;

  if (!teamId || !keyId || !rawPrivateKey) {
    return NextResponse.json(
      { configured: false, error: 'Apple Music integration is not configured.' },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  // Return cached token if still valid for more than 5 minutes
  const now = Date.now();
  if (cachedDeveloperToken && now < cachedExpiresAt - 300_000) {
    return NextResponse.json(
      {
        token: cachedDeveloperToken,
        configured: true,
        expiresAt: new Date(cachedExpiresAt).toISOString(),
      },
      { headers: NO_STORE_HEADERS }
    );
  }

  try {
    // Strip surrounding quotes if present and normalize newlines in private key
    let privateKeyPem = rawPrivateKey.trim();
    if (
      (privateKeyPem.startsWith('"') && privateKeyPem.endsWith('"')) ||
      (privateKeyPem.startsWith("'") && privateKeyPem.endsWith("'"))
    ) {
      privateKeyPem = privateKeyPem.slice(1, -1);
    }
    privateKeyPem = privateKeyPem.replace(/\\n/g, '\n').trim();

    // Import ES256 PKCS#8 private key
    const privateKey = await importPKCS8(privateKeyPem, 'ES256');

    // Keep client-exposed developer token short-lived (1 hour) to limit abuse if scraped
    const expSeconds = Math.floor(now / 1000) + 3600;

    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: keyId })
      .setIssuer(teamId)
      .setIssuedAt(Math.floor(now / 1000))
      .setExpirationTime(expSeconds)
      .sign(privateKey);

    cachedDeveloperToken = token;
    cachedExpiresAt = expSeconds * 1000;

    return NextResponse.json(
      {
        token,
        configured: true,
        expiresAt: new Date(cachedExpiresAt).toISOString(),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[Apple Music Token API] Error generating developer token:', err);
    return NextResponse.json(
      { configured: false, error: 'Failed to generate Apple Music token.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
