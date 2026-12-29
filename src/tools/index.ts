import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Ctx } from '../core/plan.js';
import { registerUserTools } from './users.js';
import { registerNodeTools } from './nodes.js';
import { registerHostTools } from './hosts.js';
import { registerSystemTools } from './system.js';
import { registerSubscriptionTools } from './subscriptions.js';
import { registerSubscriptionRenderTools } from './subscription-render.js';
import { registerInboundTools } from './inbounds.js';
import { registerSquadTools } from './squads.js';
import { registerHwidTools } from './hwid.js';
import { registerApiTokenTools } from './api-tokens.js';
import { registerKeygenTools } from './keygen.js';
import { registerInfraBillingTools } from './infra-billing.js';
import { registerSnippetTools } from './snippets.js';
import { registerExternalSquadTools } from './external-squads.js';
import { registerSettingsTools } from './settings.js';
import { registerSubPageConfigTools } from './subscription-page-configs.js';
import { registerNodePluginTools } from './node-plugins.js';
import { registerNodeIntegrationTools } from './node-integrations.js';
import { registerConnectionTools } from './connections.js';
import { registerBandwidthTools } from './bandwidth.js';
import { registerMetadataTools } from './metadata.js';
import { registerFleetTools } from './fleet.js';
import { registerMaintenanceTools } from './maintenance.js';

export function registerAllTools(server: McpServer, ctx: Ctx) {
    const { client } = ctx;
    const readonly = ctx.config.readonly;
    // cross-cutting views and safe editing
    registerFleetTools(server, ctx);
    registerMaintenanceTools(server, ctx);
    registerSubscriptionRenderTools(server, ctx);
    // domain tools
    registerUserTools(server, client, readonly);
    registerNodeTools(server, ctx);
    registerHostTools(server, ctx);
    registerInboundTools(server, ctx);
    registerSubscriptionTools(server, ctx);
    registerSquadTools(server, ctx);
    registerSystemTools(server, client);
    registerBandwidthTools(server, client);
    registerExternalSquadTools(server, client, readonly);
    registerHwidTools(server, client, readonly);
    registerConnectionTools(server, client, readonly);
    registerApiTokenTools(server, client, readonly);
    registerKeygenTools(server, client, readonly);
    registerInfraBillingTools(server, client, readonly);
    registerSnippetTools(server, client, readonly);
    registerSettingsTools(server, client, readonly);
    registerSubPageConfigTools(server, client, readonly);
    registerNodePluginTools(server, client, readonly);
    registerNodeIntegrationTools(server, client, readonly);
    registerMetadataTools(server, client, readonly);
}
