"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const streamableHttp_js_1 = require("@modelcontextprotocol/sdk/server/streamableHttp.js");
const zod_1 = require("zod");
const server = new mcp_js_1.McpServer({
    name: 'tvmaze-server',
    version: '0.1.0'
});
const endpointLines = [
    'Search endpoint: https://api.tvmaze.com/search/shows?q=<query>',
    'Show endpoint: https://api.tvmaze.com/shows/{id}',
    'Cast endpoint: https://api.tvmaze.com/shows/{id}/cast',
    'Crew endpoint: https://api.tvmaze.com/shows/{id}/crew',
    'Seasons endpoint: https://api.tvmaze.com/shows/{id}/seasons',
    'Episodes endpoint: https://api.tvmaze.com/seasons/{id}/episodes[?embed=guestcast]'
];
const parseListFromEnv = (value) => {
    if (!value) {
        return undefined;
    }
    const list = value
        .split(',')
        .map(entry => entry.trim())
        .filter(Boolean);
    return list.length > 0 ? list : undefined;
};
const searchInputSchema = zod_1.z.object({
    query: zod_1.z.string().min(1, 'Provide a search query'),
    limit: zod_1.z
        .number()
        .int()
        .min(1)
        .max(20)
        .default(5)
        .describe('Maximum number of shows to return (1-20)')
});
const showSchema = zod_1.z.object({
    id: zod_1.z.number(),
    name: zod_1.z.string(),
    url: zod_1.z.string().url(),
    type: zod_1.z.string().nullable().optional(),
    language: zod_1.z.string().nullable().optional(),
    genres: zod_1.z.array(zod_1.z.string()),
    status: zod_1.z.string().nullable().optional(),
    premiered: zod_1.z.string().nullable().optional(),
    officialSite: zod_1.z.string().url().nullable().optional(),
    rating: zod_1.z
        .object({
        average: zod_1.z.number().nullable()
    })
        .nullable()
        .optional(),
    summary: zod_1.z.string().nullable().optional()
});
const searchOutputSchema = zod_1.z.object({
    query: zod_1.z.string(),
    results: zod_1.z.array(zod_1.z.object({
        score: zod_1.z.number(),
        show: showSchema
    }))
});
const showDetailsInputSchema = zod_1.z.object({
    id: zod_1.z
        .number()
        .int()
        .positive()
        .describe('TVMaze show ID, e.g. https://api.tvmaze.com/shows/{id}')
});
const showDetailsOutputSchema = zod_1.z.object({
    show: showSchema
});
const imageSchema = zod_1.z
    .object({
    medium: zod_1.z.string().url().nullable(),
    original: zod_1.z.string().url().nullable()
})
    .partial();
const personSchema = zod_1.z
    .object({
    id: zod_1.z.number(),
    name: zod_1.z.string(),
    url: zod_1.z.string().url().optional(),
    country: zod_1.z
        .object({
        name: zod_1.z.string().nullable(),
        code: zod_1.z.string().nullable(),
        timezone: zod_1.z.string().nullable()
    })
        .nullable()
        .optional(),
    birthday: zod_1.z.string().nullable().optional(),
    deathday: zod_1.z.string().nullable().optional(),
    gender: zod_1.z.string().nullable().optional(),
    image: imageSchema.nullable().optional()
})
    .passthrough();
const characterSchema = zod_1.z
    .object({
    id: zod_1.z.number(),
    name: zod_1.z.string(),
    url: zod_1.z.string().url().optional(),
    image: imageSchema.nullable().optional()
})
    .passthrough();
const castMemberSchema = zod_1.z.object({
    person: personSchema,
    character: characterSchema.nullable().optional(),
    self: zod_1.z.boolean().optional(),
    voice: zod_1.z.boolean().optional()
});
const crewMemberSchema = zod_1.z.object({
    type: zod_1.z.string(),
    person: personSchema
});
const castCrewInputSchema = zod_1.z.object({
    id: zod_1.z
        .number()
        .int()
        .positive()
        .describe('TVMaze show ID, e.g. https://api.tvmaze.com/shows/{id}'),
    castLimit: zod_1.z
        .number()
        .int()
        .min(1)
        .max(20)
        .default(5)
        .describe('Number of cast entries to highlight in plaintext output')
        .optional(),
    crewLimit: zod_1.z
        .number()
        .int()
        .min(1)
        .max(20)
        .default(5)
        .describe('Number of crew entries to highlight in plaintext output')
        .optional()
});
const castCrewOutputSchema = zod_1.z.object({
    showId: zod_1.z.number(),
    cast: zod_1.z.array(castMemberSchema),
    crew: zod_1.z.array(crewMemberSchema)
});
const seasonSchema = zod_1.z.object({
    id: zod_1.z.number(),
    number: zod_1.z.number().nullable(),
    name: zod_1.z.string().nullable(),
    episodeOrder: zod_1.z.number().nullable().optional(),
    premiereDate: zod_1.z.string().nullable().optional(),
    endDate: zod_1.z.string().nullable().optional(),
    network: zod_1.z
        .object({
        id: zod_1.z.number(),
        name: zod_1.z.string(),
        country: zod_1.z
            .object({
            name: zod_1.z.string().nullable(),
            code: zod_1.z.string().nullable(),
            timezone: zod_1.z.string().nullable()
        })
            .nullable()
            .optional()
    })
        .nullable()
        .optional(),
    webChannel: zod_1.z
        .object({
        id: zod_1.z.number(),
        name: zod_1.z.string(),
        country: zod_1.z
            .object({
            name: zod_1.z.string().nullable(),
            code: zod_1.z.string().nullable(),
            timezone: zod_1.z.string().nullable()
        })
            .nullable()
            .optional()
    })
        .nullable()
        .optional(),
    image: imageSchema.nullable().optional(),
    summary: zod_1.z.string().nullable().optional()
});
const episodeSchema = zod_1.z.object({
    id: zod_1.z.number(),
    name: zod_1.z.string(),
    season: zod_1.z.number(),
    number: zod_1.z.number().nullable().optional(),
    airdate: zod_1.z.string().nullable().optional(),
    airtime: zod_1.z.string().nullable().optional(),
    airstamp: zod_1.z.string().nullable().optional(),
    runtime: zod_1.z.number().nullable().optional(),
    rating: zod_1.z
        .object({
        average: zod_1.z.number().nullable()
    })
        .nullable()
        .optional(),
    summary: zod_1.z.string().nullable().optional(),
    image: imageSchema.nullable().optional(),
    _embedded: zod_1.z
        .object({
        guestcast: zod_1.z
            .array(zod_1.z.object({
            person: personSchema,
            character: characterSchema.nullable().optional(),
            self: zod_1.z.boolean().optional(),
            voice: zod_1.z.boolean().optional()
        }))
            .optional()
    })
        .optional()
});
const seasonsInputSchema = zod_1.z.object({
    showId: zod_1.z
        .number()
        .int()
        .positive()
        .describe('TVMaze show ID e.g. /shows/{id}'),
    previewLimit: zod_1.z
        .number()
        .int()
        .min(1)
        .max(20)
        .default(5)
        .describe('Number of seasons to highlight in plaintext output')
        .optional()
});
const seasonsOutputSchema = zod_1.z.object({
    showId: zod_1.z.number(),
    seasons: zod_1.z.array(seasonSchema)
});
const episodesInputSchema = zod_1.z.object({
    seasonId: zod_1.z
        .number()
        .int()
        .positive()
        .describe('TVMaze season ID e.g. /seasons/{id}'),
    includeGuestCast: zod_1.z.boolean().default(false),
    previewLimit: zod_1.z
        .number()
        .int()
        .min(1)
        .max(20)
        .default(5)
        .describe('Number of episodes to highlight in plaintext output')
        .optional()
});
const episodesOutputSchema = zod_1.z.object({
    seasonId: zod_1.z.number(),
    includeGuestCast: zod_1.z.boolean(),
    episodes: zod_1.z.array(episodeSchema)
});
const stripHtml = (value) => {
    if (!value) {
        return null;
    }
    return value.replace(/<[^>]+>/g, '').trim() || null;
};
server.registerTool('search_tv_shows', {
    title: 'Search TV Shows',
    description: 'Find shows using the TVMaze search API',
    inputSchema: searchInputSchema,
    outputSchema: searchOutputSchema
}, async ({ query, limit = 5 }) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const url = new URL('https://api.tvmaze.com/search/shows');
        url.searchParams.set('q', query);
        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                'Accept-Encoding': 'gzip, deflate'
            }
        });
        if (!response.ok) {
            throw new Error(`TVMaze responded with ${response.status}`);
        }
        const rawResults = (await response.json());
        const limited = rawResults.slice(0, limit);
        const normalized = searchOutputSchema.parse({
            query,
            results: limited.map(item => ({
                score: item.score,
                show: {
                    ...item.show,
                    summary: stripHtml(item.show.summary)
                }
            }))
        });
        const lines = normalized.results.map(result => {
            const show = result.show;
            return [
                `${show.name} (score ${result.score.toFixed(2)})`,
                `Genres: ${show.genres.join(', ') || 'n/a'}`,
                show.language ? `Language: ${show.language}` : null,
                show.status ? `Status: ${show.status}` : null,
                show.rating?.average ? `Rating: ${show.rating.average}` : null,
                show.premiered ? `Premiered: ${show.premiered}` : null,
                show.officialSite ? `Official Site: ${show.officialSite}` : null,
                `URL: ${show.url}`,
                show.summary ? `Summary: ${show.summary}` : null
            ]
                .filter(Boolean)
                .join('\n');
        });
        return {
            content: [
                {
                    type: 'text',
                    text: lines.join('\n\n') || 'No results'
                }
            ],
            structuredContent: normalized
        };
    }
    catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            throw new Error('TVMaze request timed out');
        }
        throw error;
    }
    finally {
        clearTimeout(timeout);
    }
});
server.registerTool('get_tv_show', {
    title: 'Get TV Show by ID',
    description: 'Retrieve TV show metadata from TVMaze using its numeric ID',
    inputSchema: showDetailsInputSchema,
    outputSchema: showDetailsOutputSchema
}, async ({ id }) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch(`https://api.tvmaze.com/shows/${id}`, {
            signal: controller.signal,
            headers: {
                'Accept-Encoding': 'gzip, deflate'
            }
        });
        if (response.status === 404) {
            throw new Error(`TV show with ID ${id} was not found`);
        }
        if (!response.ok) {
            throw new Error(`TVMaze responded with ${response.status}`);
        }
        const data = (await response.json());
        const normalized = showDetailsOutputSchema.parse({
            show: {
                ...data,
                summary: stripHtml(data.summary)
            }
        });
        const show = normalized.show;
        const lines = [
            `${show.name} (ID ${show.id})`,
            `Genres: ${show.genres.join(', ') || 'n/a'}`,
            show.language ? `Language: ${show.language}` : null,
            show.status ? `Status: ${show.status}` : null,
            show.rating?.average ? `Rating: ${show.rating.average}` : null,
            show.premiered ? `Premiered: ${show.premiered}` : null,
            show.officialSite ? `Official Site: ${show.officialSite}` : null,
            `URL: ${show.url}`,
            show.summary ? `Summary: ${show.summary}` : null
        ]
            .filter(Boolean)
            .join('\n');
        return {
            content: [
                {
                    type: 'text',
                    text: lines
                }
            ],
            structuredContent: normalized
        };
    }
    catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            throw new Error('TVMaze request timed out');
        }
        throw error;
    }
    finally {
        clearTimeout(timeout);
    }
});
server.registerTool('get_tv_show_people', {
    title: 'Get TV Show Cast & Crew',
    description: 'Fetch cast and crew information for a given TVMaze show ID',
    inputSchema: castCrewInputSchema,
    outputSchema: castCrewOutputSchema
}, async ({ id, castLimit = 5, crewLimit = 5 }) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const [castResponse, crewResponse] = await Promise.all([
            fetch(`https://api.tvmaze.com/shows/${id}/cast`, {
                signal: controller.signal,
                headers: {
                    'Accept-Encoding': 'gzip, deflate'
                }
            }),
            fetch(`https://api.tvmaze.com/shows/${id}/crew`, {
                signal: controller.signal,
                headers: {
                    'Accept-Encoding': 'gzip, deflate'
                }
            })
        ]);
        if (castResponse.status === 404 || crewResponse.status === 404) {
            throw new Error(`TV show with ID ${id} was not found`);
        }
        if (!castResponse.ok) {
            throw new Error(`TVMaze cast endpoint responded with ${castResponse.status}`);
        }
        if (!crewResponse.ok) {
            throw new Error(`TVMaze crew endpoint responded with ${crewResponse.status}`);
        }
        const [rawCast, rawCrew] = (await Promise.all([
            castResponse.json(),
            crewResponse.json()
        ]));
        const normalized = castCrewOutputSchema.parse({
            showId: id,
            cast: rawCast,
            crew: rawCrew
        });
        const castLines = normalized.cast
            .slice(0, castLimit)
            .map(entry => {
            const actor = entry.person.name;
            const role = entry.character?.name ? ` as ${entry.character.name}` : '';
            const flags = [
                entry.self ? 'self' : null,
                entry.voice ? 'voice' : null
            ]
                .filter(Boolean)
                .join(', ');
            const extras = flags ? ` (${flags})` : '';
            return `- ${actor}${role}${extras}`;
        })
            .join('\n');
        const crewLines = normalized.crew
            .slice(0, crewLimit)
            .map(entry => `- ${entry.person.name} — ${entry.type}`)
            .join('\n');
        const textChunks = [
            `Cast (${normalized.cast.length} total):`,
            castLines || '- None listed',
            '',
            `Crew (${normalized.crew.length} total):`,
            crewLines || '- None listed'
        ];
        return {
            content: [
                {
                    type: 'text',
                    text: textChunks.join('\n')
                }
            ],
            structuredContent: normalized
        };
    }
    catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            throw new Error('TVMaze request timed out');
        }
        throw error;
    }
    finally {
        clearTimeout(timeout);
    }
});
server.registerTool('get_tv_show_seasons', {
    title: 'Get TV Show Seasons',
    description: 'List all seasons for a TVMaze show ID',
    inputSchema: seasonsInputSchema,
    outputSchema: seasonsOutputSchema
}, async ({ showId, previewLimit = 5 }) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch(`https://api.tvmaze.com/shows/${showId}/seasons`, {
            signal: controller.signal,
            headers: {
                'Accept-Encoding': 'gzip, deflate'
            }
        });
        if (response.status === 404) {
            throw new Error(`TV show with ID ${showId} was not found`);
        }
        if (!response.ok) {
            throw new Error(`TVMaze seasons endpoint responded with ${response.status}`);
        }
        const rawSeasons = (await response.json());
        const normalized = seasonsOutputSchema.parse({
            showId,
            seasons: rawSeasons.map(season => ({
                ...season,
                summary: stripHtml(season.summary)
            }))
        });
        const preview = normalized.seasons
            .slice(0, previewLimit)
            .map(season => {
            const label = season.number !== null ? `Season ${season.number}` : 'Season';
            const title = season.name ? ` — ${season.name}` : '';
            const dates = season.premiereDate || season.endDate
                ? ` (${season.premiereDate || '?'} – ${season.endDate || '?'})`
                : '';
            const episodes = season.episodeOrder !== null && season.episodeOrder !== undefined
                ? ` • ${season.episodeOrder} episodes`
                : '';
            return `- ${label}${title}${dates}${episodes}`;
        })
            .join('\n');
        return {
            content: [
                {
                    type: 'text',
                    text: [
                        `Seasons for show ${showId} (${normalized.seasons.length} total):`,
                        preview || '- None found'
                    ].join('\n')
                }
            ],
            structuredContent: normalized
        };
    }
    catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            throw new Error('TVMaze request timed out');
        }
        throw error;
    }
    finally {
        clearTimeout(timeout);
    }
});
server.registerTool('get_season_episodes', {
    title: 'Get Season Episodes',
    description: 'List episodes for a TVMaze season ID, optionally including guest cast information',
    inputSchema: episodesInputSchema,
    outputSchema: episodesOutputSchema
}, async ({ seasonId, includeGuestCast = false, previewLimit = 5 }) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const url = new URL(`https://api.tvmaze.com/seasons/${seasonId}/episodes`);
        if (includeGuestCast) {
            url.searchParams.set('embed', 'guestcast');
        }
        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                'Accept-Encoding': 'gzip, deflate'
            }
        });
        if (response.status === 404) {
            throw new Error(`Season with ID ${seasonId} was not found`);
        }
        if (!response.ok) {
            throw new Error(`TVMaze episodes endpoint responded with ${response.status}`);
        }
        const rawEpisodes = (await response.json());
        const normalized = episodesOutputSchema.parse({
            seasonId,
            includeGuestCast,
            episodes: rawEpisodes.map(episode => ({
                ...episode,
                summary: stripHtml(episode.summary)
            }))
        });
        const preview = normalized.episodes
            .slice(0, previewLimit)
            .map(episode => {
            const number = episode.number !== null && episode.number !== undefined
                ? `E${episode.number.toString().padStart(2, '0')}`
                : 'Episode';
            const rating = episode.rating?.average !== null && episode.rating?.average !== undefined
                ? ` • Rating: ${episode.rating.average}`
                : '';
            const guestCount = includeGuestCast && episode._embedded?.guestcast
                ? ` • Guest Cast: ${episode._embedded.guestcast.length}`
                : '';
            return `- ${number}: ${episode.name || 'Untitled'} (${episode.airdate || '?'})${rating}${guestCount}`;
        })
            .join('\n');
        return {
            content: [
                {
                    type: 'text',
                    text: [
                        `Episodes for season ${seasonId} (${normalized.episodes.length} total):`,
                        preview || '- None found'
                    ].join('\n')
                }
            ],
            structuredContent: normalized
        };
    }
    catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            throw new Error('TVMaze request timed out');
        }
        throw error;
    }
    finally {
        clearTimeout(timeout);
    }
});
async function startStdioServer() {
    const transport = new stdio_js_1.StdioServerTransport();
    console.log([
        'TVMaze MCP server ready (stdio transport).',
        'Start via `npm run dev` (TS) or `npm start` (JS) from your MCP client.',
        ...endpointLines
    ].join('\n'));
    await server.connect(transport);
}
async function startHttpServer() {
    const app = (0, express_1.default)();
    app.use(express_1.default.json());
    app.post('/mcp', async (req, res) => {
        const allowedHosts = parseListFromEnv(process.env.TVMAZE_ALLOWED_HOSTS);
        const allowedOrigins = parseListFromEnv(process.env.TVMAZE_ALLOWED_ORIGINS);
        const transport = new streamableHttp_js_1.StreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
            enableDnsRebindingProtection: process.env.TVMAZE_ENABLE_DNS_PROTECTION !== 'false',
            ...(allowedHosts ? { allowedHosts } : {}),
            ...(allowedOrigins ? { allowedOrigins } : {})
        });
        res.on('close', () => {
            transport.close();
        });
        try {
            await server.connect(transport);
            await transport.handleRequest(req, res, req.body);
        }
        catch (error) {
            console.error('HTTP transport error:', error);
            if (!res.headersSent) {
                res.status(500).json({ error: 'Internal MCP server error' });
            }
        }
    });
    const port = Number(process.env.PORT ?? process.env.TVMAZE_PORT ?? 3000);
    app.listen(port, () => {
        console.log([
            `TVMaze MCP HTTP server listening on http://0.0.0.0:${port}/mcp`,
            'Configure TVMAZE_ALLOWED_HOSTS / TVMAZE_ALLOWED_ORIGINS for production deployments.',
            ...endpointLines
        ].join('\n'));
    }).on('error', error => {
        console.error('HTTP server error:', error);
        process.exit(1);
    });
}
async function main() {
    const mode = (process.env.TVMAZE_TRANSPORT ?? 'stdio').toLowerCase();
    if (mode === 'http') {
        await startHttpServer();
        return;
    }
    if (mode !== 'stdio') {
        console.warn(`Unknown TVMAZE_TRANSPORT "${mode}", defaulting to stdio.`);
    }
    await startStdioServer();
}
main().catch(error => {
    console.error('Server error:', error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map