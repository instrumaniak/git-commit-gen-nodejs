#!/usr/bin/env node

const { execSync } = require('child_process');
const { LLM_MODEL_NAME, LLM_HOST, LLM_PORT, MAX_DIFF_LENGTH } = require('./config');

function getClipboardCommand() {
  const platform = process.platform;
  if (platform === 'darwin') return 'pbcopy';
  if (platform === 'linux') return 'xclip -selection clipboard -f';
  if (platform === 'win32') return 'clip';
  return null;
}

function copyToClipboard(text) {
  const cmd = getClipboardCommand();
  if (!cmd) {
    console.warn('Warning: Clipboard not supported on this platform.');
    return false;
  }
  try {
    execSync(cmd, { input: text, encoding: 'utf8', stdio: ['pipe', 'ignore', 'ignore'] });
    return true;
  } catch (error) {
    console.warn(`Warning: Failed to copy to clipboard.`);
    return false;
  }
}

function getStagedDiff() {
  try {
    // First check if we're in a git repo
    execSync('git rev-parse --git-dir', { encoding: 'utf8' });
    const diff = execSync('git diff --staged', { encoding: 'utf8' });
    return diff;
  } catch (error) {
    if (error.message.includes('not a git repository') || error.status === 128) {
      throw new Error('not-a-git-repo');
    }
    return '';
  }
}

function getStagedFiles() {
  try {
    const files = execSync('git diff --staged --name-only', { encoding: 'utf8' });
    return files.trim();
  } catch (error) {
    return '';
  }
}

async function fetchLLM(prompt) {
  try {
    const response = await fetch(`http://${LLM_HOST}:${LLM_PORT}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: LLM_MODEL_NAME,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        stream: false
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    return response.json();
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED' || error.message.includes('fetch failed')) {
      throw new Error('ollama-not-running');
    }
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`Usage: gcgen [options]

Generate a conventional commit message from staged git changes using a local LLM.

Options:
  --copy    Copy the generated commit message to clipboard
  --help    Show this help message

Examples:
  gcgen
  gcgen --copy`);
    process.exit(0);
  }

  const copyFlag = args.includes('--copy') || args.includes('-c');

  let diff;
  try {
    diff = getStagedDiff();
  } catch (error) {
    if (error.message === 'not-a-git-repo') {
      console.error('Error: Not a git repository.');
      console.error('Please run this command from within a git repository.');
      process.exit(1);
    }
    throw error;
  }

  if (!diff || diff.trim() === '') {
    console.error('Error: No staged changes found.');
    console.error('Please stage your changes with `git add` before generating a commit message.');
    process.exit(1);
  }

  const stagedFiles = getStagedFiles();
  if (stagedFiles) {
    const files = stagedFiles.split('\n').map(f => '  ' + f).join('\n');
    console.log('Staged files:\n' + files + '\n');
  }

  let diffToSend = diff;
  let truncated = false;

  if (diff.length > MAX_DIFF_LENGTH) {
    diffToSend = diff.slice(0, MAX_DIFF_LENGTH);
    truncated = true;
    console.warn(`Warning: Diff is too large (${diff.length} chars). Truncating to ${MAX_DIFF_LENGTH} chars.`);
    console.warn('');
  }

  const prompt = `Generate a concise, conventional commit message (following Conventional Commits format like "feat: add user authentication" or "fix: resolve login bug") for the following git diff. Only output the commit message, nothing else:

${diffToSend}`;

  try {
    console.log(`Generating commit message using ${LLM_MODEL_NAME}...\n`);
    const startTime = Date.now();
    const response = await fetchLLM(prompt);
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    const commitMessage = response.message?.content?.trim();

    if (commitMessage) {
      console.log(commitMessage);
      console.log(`\n(Generated in ${duration}s)`);

      if (copyFlag) {
        const copied = copyToClipboard(commitMessage);
        if (copied) {
          console.log('\nCopied to clipboard!');
        }
      }
      process.exit(0);
    } else {
      console.error('Error: Failed to generate commit message from LLM.');
      process.exit(1);
    }
  } catch (error) {
    if (error.message === 'ollama-not-running') {
      console.error('Error: Ollama is not running.');
      console.error(`Make sure Ollama is running at http://${LLM_HOST}:${LLM_PORT}`);
      process.exit(1);
    }
    console.error('Error connecting to LLM:', error.message);
    console.error(`Make sure the LLM server is running at http://${LLM_HOST}:${LLM_PORT}`);
    process.exit(1);
  }
}

main();
