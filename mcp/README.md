# MCP Resume Server

This is a Model Context Protocol (MCP) server that answers questions about Mahfuz's resume.

## Features

- **Tool**: `query_resume` — Query the resume for specific information (name, skills, experience, education, contact, etc.)
- **Resource**: `resume://full` — Access the complete resume JSON

## Setup

1. Install dependencies

```bash
cd myintro
npm install
```

2. Configure in VS Code

Add to `.vscode/mcp.json`:

```json
{
  "servers": {
    "about_myself": {
      "command": "node",
      "args": ["${workspaceFolder}/mcp/server.js"],
      "cwd": "${workspaceFolder}"
    }
  }
}
```

3. Restart VS Code or reload the MCP servers

## Usage

Once configured, you can ask GitHub Copilot questions like:
- "What is my name?"
- "What are my skills?"
- "Show my work experience"
- "What's my contact info?"

The `query_resume` tool will automatically search and return relevant sections from your resume.

## Notes

- This server uses a simple keyword overlap ranking algorithm
- It runs locally via stdio and does not call external services
- The resume data is stored in `mcp/resume.json`
