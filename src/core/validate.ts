import {
    CreateHostCommand,
    UpdateHostCommand,
    UpdateNodeCommand,
    CreateNodeCommand,
    UpdateConfigProfileCommand,
    UpdateSubscriptionTemplateCommand,
} from '@remnawave/backend-contract';

type Schema = { safeParse: (v: unknown) => { success: boolean; error?: { issues: Array<{ path: PropertyKey[]; message: string }> } } };

const SCHEMAS: Record<string, Schema> = {
    createHost: CreateHostCommand.RequestBodySchema as unknown as Schema,
    updateHost: UpdateHostCommand.RequestBodySchema as unknown as Schema,
    createNode: CreateNodeCommand.RequestBodySchema as unknown as Schema,
    updateNode: UpdateNodeCommand.RequestBodySchema as unknown as Schema,
    updateConfigProfile: UpdateConfigProfileCommand.RequestBodySchema as unknown as Schema,
    updateSubscriptionTemplate: UpdateSubscriptionTemplateCommand.RequestBodySchema as unknown as Schema,
};

/**
 * Validate a request body against the contract's own zod schema before sending it,
 * so a bad field is reported by name ("serverDescription: max 30") at plan time.
 */
export function contractIssues(kind: keyof typeof SCHEMAS, body: unknown): string[] {
    const r = SCHEMAS[kind].safeParse(body);
    if (r.success) return [];
    return (r.error?.issues ?? []).slice(0, 15).map((i) => `${i.path.length ? i.path.join('.') : '(body)'}: ${i.message}`);
}

/** Reject path traversal, embedded query/fragment smuggling, and control characters on raw /api/ paths. */
export function assertSafeApiPath(apiPath: string): string {
    if (!apiPath.startsWith('/api/')) throw new Error(`Invalid API path (must start with /api/): ${apiPath}`);
    if (/[\x00-\x1f\x7f\\?#]/.test(apiPath)) throw new Error(`Invalid API path (forbidden characters/query/fragment): ${apiPath}`);
    if (apiPath.includes('..') || apiPath.includes('//')) throw new Error(`Invalid API path (traversal sequence): ${apiPath}`);
    return apiPath;
}

/** Encode a single dynamic URL path segment and reject traversal / slashes. */
export function encodePathSegment(value: string, label = 'segment'): string {
    if (!value || value === '.' || value === '..' || /[/\\\x00-\x1f\x7f?#]/.test(value)) {
        throw new Error(`Invalid URL path ${label}: ${value}`);
    }
    return encodeURIComponent(value);
}

/**
 * Static Xray Core safety blockers applied to config profiles and XRAY_JSON templates:
 *  - Rejects IPv4-mapped IPv6 CIDRs (`::ffff:*`, e.g. `::ffff:0:0/96`), which crash Xray Core
 *    geodata parser with `CIDR prefix length 96 exceeds max 32`.
 *  - Rejects `sockopt.dialerProxy = "tcp-frag"` in templates (causes mass HAProxy 5s PR drops).
 */
export function xraySafetyBlockers(doc: unknown, kind: 'config-profile' | 'sub-template'): string[] {
    const blockers: string[] = [];
    const checkRouting = (cfg: unknown, prefix: string) => {
        if (!cfg || typeof cfg !== 'object') return;
        const routing = (cfg as Record<string, unknown>).routing;
        if (!routing || typeof routing !== 'object') return;
        const rules = (routing as Record<string, unknown>).rules;
        if (!Array.isArray(rules)) return;
        rules.forEach((rule, idx) => {
            if (!rule || typeof rule !== 'object') return;
            for (const field of ['ip', 'source'] as const) {
                const list = (rule as Record<string, unknown>)[field];
                if (!Array.isArray(list)) continue;
                for (const entry of list) {
                    if (typeof entry === 'string' && entry.trim().toLowerCase().startsWith('::ffff:')) {
                        blockers.push(
                            `${prefix}routing.rules[${idx}].${field} contains forbidden IPv4-mapped IPv6 CIDR "${entry}" (rejected by Xray Core geodata parser)`,
                        );
                    }
                }
            }
        });
    };

    const checkTcpFrag = (node: unknown, p: string) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
            node.forEach((item, i) => checkTcpFrag(item, `${p}[${i}]`));
            return;
        }
        const obj = node as Record<string, unknown>;
        if (obj.dialerProxy === 'tcp-frag') {
            blockers.push(`${p}.dialerProxy uses forbidden "tcp-frag" (causes mass HAProxy ClientHello timeouts)`);
        }
        for (const [k, v] of Object.entries(obj)) checkTcpFrag(v, `${p}.${k}`);
    };

    if (Array.isArray(doc)) {
        doc.forEach((item, i) => checkRouting(item, `[${i}].`));
    } else {
        checkRouting(doc, '');
    }
    if (kind === 'sub-template') checkTcpFrag(doc, 'template');
    return blockers;
}
