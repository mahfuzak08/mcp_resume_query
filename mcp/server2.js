#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RESUME_PATH = path.join(__dirname, 'resume.json');

function loadResume() {
  try {
    const raw = fs.readFileSync(RESUME_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return { text: '', sections: {} };
  }
}

function tokenize(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[\W_]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function scoreTextAgainstQuery(text, queryTokens) {
  const tokens = tokenize(text);
  if (tokens.length === 0) return 0;
  let matches = 0;
  const tokenSet = new Set(tokens);
  for (const t of queryTokens) if (tokenSet.has(t)) matches++;
  return matches / Math.sqrt(tokens.length);
}

function buildCandidates(resume) {
  const candidates = [];

  if (resume.name) candidates.push({ key: 'name', title: 'Name', text: resume.name });
  if (resume.nickname) candidates.push({ key: 'nickname', title: 'Nickname', text: resume.nickname });
  if (resume.title) candidates.push({ key: 'title', title: 'Title', text: resume.title });
  if (resume.contact) candidates.push({ key: 'contact', title: 'Contact', text: resume.contact });
  if (resume.summary) candidates.push({ key: 'summary', title: 'Summary', text: resume.summary });

  if (Array.isArray(resume.skills)) candidates.push({ key: 'skills', title: 'Skills', text: resume.skills.join(', ') });

  if (Array.isArray(resume.experience)) {
    resume.experience.forEach((e, i) => {
      const title = `${e.title || ''} at ${e.company || ''}`.trim();
      const text = [title, e.period || '', e.description || ''].filter(Boolean).join(' - ');
      candidates.push({ key: `experience[${i}]`, title: title || `Experience ${i+1}`, text });
    });
  }

  if (Array.isArray(resume.education)) {
    resume.education.forEach((e, i) => {
      const text = [e.degree || '', e.school || '', e.period || ''].filter(Boolean).join(' - ');
      candidates.push({ key: `education[${i}]`, title: e.school || `Education ${i+1}`, text });
    });
  }

  // fallback: full text
  if (resume.text) candidates.push({ key: 'full', title: 'Full Resume', text: resume.text });

  return candidates;
}

function queryResume(query) {
  const resume = loadResume();
  const candidates = buildCandidates(resume);
  const qTokens = tokenize(query);

  const scored = candidates.map(c => ({
    key: c.key,
    title: c.title,
    text: c.text,
    score: scoreTextAgainstQuery(c.text, qTokens)
  }))
  .sort((a,b) => b.score - a.score)
  .filter(x => x.score > 0)
  .slice(0, 6);

  // If nothing matched, provide a polite fallback
  if (scored.length === 0) {
    // try simple substring search for better recall
    const fallback = candidates.filter(c => c.text.toLowerCase().includes(query.toLowerCase())).slice(0,4);
    if (fallback.length) return fallback.map(f => ({ key: f.key, title: f.title, text: f.text, score: 0 }));
    return [];
  }

  return scored;
}

const server = new Server(
  {
    name: 'about_myself',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'query_resume',
        description: 'Query Mahfuz\'s resume for specific information like name, skills, experience, education, contact, etc. Returns relevant matching sections.',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'What to search for in the resume (e.g., "skills", "name", "experience", "education")',
            },
          },
          required: ['query'],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === 'query_resume') {
    const query = request.params.arguments?.query;
    if (!query) {
      throw new Error('query parameter is required');
    }

    const results = queryResume(query);
    
    if (results.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'No matching information found in resume for: ' + query,
          },
        ],
      };
    }

    const response = results.map(r => `**${r.title}**: ${r.text}`).join('\n\n');
    
    return {
      content: [
        {
          type: 'text',
          text: response,
        },
      ],
    };
  }

  throw new Error(`Unknown tool: ${request.params.name}`);
});

server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: 'resume://full',
        name: 'Full Resume',
        description: 'Complete resume data for Md. Mahfuzur Rahman',
        mimeType: 'application/json',
      },
    ],
  };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  if (request.params.uri === 'resume://full') {
    const resume = loadResume();
    return {
      contents: [
        {
          uri: request.params.uri,
          mimeType: 'application/json',
          text: JSON.stringify(resume, null, 2),
        },
      ],
    };
  }

  throw new Error(`Unknown resource: ${request.params.uri}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('MCP Resume Server running on stdio');
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
