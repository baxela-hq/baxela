// Port of Modules\Tenant\Support\{PublicIpResolver,DomainVerificationFetcher}
// + Contracts\DomainVerificationTransport + CurlDomainVerificationTransport
// (multi-tenancy §9.7). HTTPS-only, DNS resolved once, every address must be
// public, and the connection is pinned to the validated IP while the hostname
// stays for TLS SNI / the HTTP Host header. Redirects are never followed.
import { promises as dns } from 'node:dns';
import { isIP } from 'node:net';
import * as https from 'node:https';

export const CHALLENGE_PATH = '/.well-known/baxela-verification.txt';

function inV4Range(ip: string, base: number[], bits: number): boolean {
    const parts = ip.split('.').map(Number);
    let addr = ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0;
    let net = ((base[0]! << 24) | (base[1]! << 16) | (base[2]! << 8) | base[3]!) >>> 0;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    addr = (addr & mask) >>> 0;
    net = (net & mask) >>> 0;
    return addr === net;
}

const PRIVATE_V4: Array<[number[], number]> = [
    [[10, 0, 0, 0], 8],
    [[172, 16, 0, 0], 12],
    [[192, 168, 0, 0], 16],
    [[127, 0, 0, 0], 8],
    [[169, 254, 0, 0], 16],
    [[0, 0, 0, 0], 8],
    [[100, 64, 0, 0], 10],
    [[192, 0, 0, 0], 24],
    [[192, 0, 2, 0], 24],
    [[198, 18, 0, 0], 15],
    [[198, 51, 100, 0], 24],
    [[203, 0, 113, 0], 24],
    [[224, 0, 0, 0], 4],
    [[240, 0, 0, 0], 4],
];

function isPrivateV6(ip: string): boolean {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // unique local
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true; // link-local
    if (lower.startsWith('ff')) return true; // multicast
    if (lower.startsWith('2001:db8')) return true; // documentation
    return false;
}

/** Normalized public IP, or null when not a publicly routable address. */
export function normalizePublicIp(raw: string): string | null {
    const host = raw.toLowerCase().split('%')[0]!.trim();
    // Collapse IPv4-mapped IPv6 (::ffff:a.b.c.d) before the private checks.
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(host);
    const ip = mapped ? mapped[1]! : host;
    const version = isIP(ip);
    if (version === 4) {
        if (PRIVATE_V4.some(([base, bits]) => inV4Range(ip, base, bits))) return null;
        return ip;
    }
    if (version === 6) {
        if (isPrivateV6(ip)) return null;
        return ip;
    }
    return null;
}

export class PublicIpResolver {
    async resolve(host: string): Promise<string[]> {
        const literal = normalizePublicIp(host);
        if (isIP(host.split('%')[0]!)) return literal === null ? [] : [literal];

        const ips: string[] = [];
        for (const fn of [dns.resolve4, dns.resolve6] as const) {
            try {
                for (const raw of await fn(host)) {
                    const ip = normalizePublicIp(raw);
                    if (ip !== null) ips.push(ip);
                }
            } catch {
                // no records of this family
            }
        }
        return [...new Set(ips)];
    }
}

export interface DomainVerificationTransport {
    fetch(url: string, domain: string, ip: string, port: number): Promise<string | null>;
}

/** Pins the connection to the validated IP (lookup override) with SNI/Host. */
export class HttpsDomainVerificationTransport implements DomainVerificationTransport {
    fetch(url: string, domain: string, ip: string, _port: number): Promise<string | null> {
        return new Promise((resolve) => {
            const req = https.request(
                url,
                {
                    method: 'GET',
                    timeout: 8000,
                    rejectUnauthorized: true,
                    servername: domain,
                    headers: { Host: domain, Accept: 'text/plain' },
                    // Pin DNS to the validated IP — the transport never re-resolves.
                    lookup: (_hostname, _opts, cb) => cb(null, ip, isIP(ip)),
                },
                (res) => {
                    if (res.statusCode !== 200) {
                        res.resume();
                        resolve(null);
                        return;
                    }
                    let body = '';
                    res.setEncoding('utf8');
                    res.on('data', (chunk: string) => (body += chunk));
                    res.on('end', () => {
                        const peer = (res.socket as { remoteAddress?: string } | null)?.remoteAddress ?? '';
                        resolve(peer === ip || peer === `::ffff:${ip}` ? body.trim() : null);
                    });
                },
            );
            req.on('timeout', () => req.destroy());
            req.on('error', () => resolve(null));
            req.end();
        });
    }
}

export class DomainVerificationFetcher {
    constructor(
        private readonly resolver: PublicIpResolver = new PublicIpResolver(),
        private readonly transport: DomainVerificationTransport = new HttpsDomainVerificationTransport(),
    ) {}

    async fetchToken(domain: string): Promise<string | null> {
        const ips = await this.resolver.resolve(domain);
        if (ips.length === 0) return null;
        return this.transport.fetch(`https://${domain}${CHALLENGE_PATH}`, domain, ips[0]!, 443);
    }
}