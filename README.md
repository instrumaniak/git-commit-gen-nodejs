# Git Commit Message Generator

A Node.js CLI tool that uses a local LLM (via Ollama) to generate conventional commit messages from your staged git changes.

## What It Does

- Runs `git diff --staged` to get your staged changes
- Sends the diff to a local Ollama API
- Generates a concise, conventional commit message
- Prints the result to the terminal

## Requirements

- Node.js 18+ (uses built-in `fetch`)
- Git
- Ollama running locally (default: `http://localhost:11434`)
- For `--copy` flag: `pbcopy` (Mac), `xclip` (Linux), or `clip` (Windows)

## Installation

```bash
# Clone or download the project
cd git-commit-gen-nodejs

# Install globally (requires Node.js 18+)
npm install -g .
```

## Usage

```bash
# Generate a commit message from staged changes
gcgen

# Generate and copy to clipboard (short flag: -c)
gcgen --copy
gcgen -c

# Show help
gcgen --help
gcgen -h
```

## Output Example

```
Generating commit message using gemini-3-flash-preview:cloud...

feat: add clipboard support for commit messages

(Generated in 2.45s)
```

## Features

- Detects if not in a git repository
- Handles when no changes are staged
- Truncates large diffs (over 4000 chars) with a warning
- Error handling for when Ollama is not running
- Cross-platform clipboard support via `--copy` flag
- `--help` flag for usage information

## Configuration

Edit `config.js` to customize:

```javascript
const LLM_MODEL_NAME = 'gemini-3-flash-preview:cloud';  // Model to use
const LLM_HOST = 'localhost';                            // Ollama host
const LLM_PORT = 11434;                                  // Ollama port
const MAX_DIFF_LENGTH = 4000;                            // Max diff chars sent to LLM
```

---

Note: This project was generated using Claude Code with the Ollama cloud model minimax-m2.5.
