import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

function queryResume(query) {
  const resume = loadResume();
  const candidates = buildCandidates(resume);
  const queryTokens = tokenize(query);

  const scored = candidates
    .map((c) => ({
      ...c,
      score: scoreTextAgainstQuery(c.text, queryTokens),
    }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((c) => `${c.title}: ${c.text}`);
}

function loadResume() {
  // Load resume data from JSON file
  const resumeData = require('./resume.json');
  return resumeData;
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
  if (resume.date_of_birth) candidates.push({ key: 'date_of_birth', title: 'Date of Birth', text: resume.date_of_birth });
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
      const title = `${e.degree || ''} at ${e.school || ''}`.trim();
      const text = [title, e.period || ''].filter(Boolean).join(' - ');
      candidates.push({ key: `education[${i}]`, title: title || `Education ${i+1}`, text });
    });
  }

  return candidates;
}

// Create server instance
const server = new McpServer({
  name: "mahfuz-resume",
  version: "1.0.0",
});

// Replace the server.tool() call with this:
server.tool(
  "getMahfuzInfoByQuery",
  "Query Mahfuz's resume for specific information like name, skills, experience, education, contact, etc. Returns relevant matching sections.",
  {
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: 'What to search for in the resume (e.g., "skills", "name", "experience", "education", "date of birth")',
        },
      },
      required: ["query"],
    },
  },
  async (args) => {
    const query = args.query;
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

    const content = results.map((section) => ({
      type: 'text',
      text: section,
    }));

    return { content };
  }
);

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Weather MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});